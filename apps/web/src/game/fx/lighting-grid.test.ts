import { describe, expect, it } from 'vitest'
import { computeReach, falloff, flicker, LightGrid, transmit, type LightMapTiles } from './lighting-grid'

// 5x3 tiles with one pillar in the middle; the left tiles are red, the rest grey.
const tiles: LightMapTiles = { cols: 5, rows: 3, tile: 16, opacity: (x, y) => (x === 2 && y === 1 ? 0.2 : 0), albedo: (x) => (x === 0 ? [0.8, 0, 0] : [0.5, 0.5, 0.5]) }

describe('transmit', () => {
  it('casts a shadow behind a pillar, not beside it', () => {
    expect(transmit(tiles, 8, 24, 72, 24)).toBeCloseTo(Math.exp(-16 * 0.2))
    expect(transmit(tiles, 8, 24, 24, 24)).toBe(1)
    expect(transmit(tiles, 8, 8, 72, 8)).toBe(1)
  })
  it('gives a soft edge: a ray that grazes the pillar loses less', () => {
    const graze = transmit(tiles, 8, 12, 72, 20)
    expect(graze).toBeGreaterThan(transmit(tiles, 8, 24, 72, 24))
    expect(graze).toBeLessThan(1)
  })
  it('never blocks a light with its own tile, and passes freely outside the map', () => {
    expect(transmit(tiles, 40, 24, 40, 60)).toBe(1)
    expect(transmit(tiles, -50, -50, -10, 200)).toBe(1)
    expect(transmit(null, 0, 0, 100, 100)).toBe(1)
  })
})

it('falloff goes from 1 to 0 at the radius', () => {
  expect(falloff(0, 50)).toBe(1)
  expect(falloff(50, 50)).toBe(0)
  expect(falloff(20, 50)).toBeGreaterThan(falloff(30, 50))
})

it('flicker stays between 0.55 and 1 and barely moves when motion is reduced', () => {
  for (let t = 0; t < 20_000; t += 33) {
    expect(flicker(t, 0.3, 1)).toBeGreaterThanOrEqual(0.55)
    expect(flicker(t, 0.3, 1)).toBeLessThanOrEqual(1)
    expect(flicker(t, 0.3, 1, true)).toBeGreaterThanOrEqual(0.88)
  }
})

describe('LightGrid', () => {
  const lit = (frames: number) => {
    const g = new LightGrid()
    g.frame(0, 0, 20, 12, tiles, [0, 0, 0])
    for (let i = 0; i < frames; i++) { g.clear(); g.add(computeReach(tiles, 8, 24, 60), [1, 1, 1], 1, 0); g.finish([0.1, 0.1, 0.2], 1) }
    return g
  }
  it('adds ambient, direct light and shadow', () => {
    const g = lit(1)
    const near = g.sample(24, 24, [])[1], behind = g.sample(60, 24, [])[1]
    expect(near).toBeGreaterThan(behind)
    expect(behind).toBeGreaterThanOrEqual(0.1)
  })
  it('bounces the colour of the surface and settles instead of growing forever', () => {
    const [r, g] = lit(30).sample(8, 24, [])
    expect(r).toBeGreaterThan(g)
    expect(lit(60).sample(8, 24, [])[0]).toBeCloseTo(r, 2)
  })
  it('clips lights that lie partly or fully outside the window', () => {
    const g = new LightGrid()
    g.frame(0, 0, 10, 10, null, [0, 0, 0])
    g.clear()
    g.add(computeReach(null, -10, 5, 30), [1, 0, 0], 1, 0)
    g.add(computeReach(null, 900, 900, 30), [1, 0, 0], 1, 0)
    g.finish([0, 0, 0], 0)
    expect(g.sample(2, 5, [])[0]).toBeGreaterThan(0)
    expect(g.sample(36, 36, [])[0]).toBe(0)
  })
})
