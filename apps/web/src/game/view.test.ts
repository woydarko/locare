import { describe, expect, it } from 'vitest'
import { computeView, HUD_BAR } from './view'

const SCREENS: [number, number, number][] = [[1536, 702, 1.25], [1920, 1080, 1], [1280, 720, 1], [1366, 768, 1], [1440, 900, 2], [2560, 1080, 1], [3840, 2160, 1.5], [1707, 960, 1.5]]

describe('computeView', () => {
  it('uses a whole number of device pixels per game pixel and fills the window', () => {
    for (const [w, h, dpr] of SCREENS) {
      const v = computeView(w, h, dpr)
      expect((v.zoom * dpr) % 1).toBeCloseTo(0, 6)
      expect(v.width * v.zoom).toBeGreaterThanOrEqual(w - 1e-6)
      expect(v.height * v.zoom).toBeGreaterThanOrEqual(h - 1e-6)
    }
  })
  it('keeps the arena centred with room for the HUD above and below', () => {
    for (const [w, h, dpr] of SCREENS) {
      const v = computeView(w, h, dpr)
      expect(-v.top).toBeGreaterThanOrEqual(HUD_BAR)
      expect(v.bottom - 180).toBeGreaterThanOrEqual(HUD_BAR)
      expect(v.left).toBeLessThanOrEqual(0)
      expect(Math.abs(-v.left - (v.right - 320))).toBeLessThanOrEqual(1)
    }
  })
  it('never goes below one device pixel per game pixel', () => {
    expect(computeView(200, 100).zoom).toBe(1)
  })
})
