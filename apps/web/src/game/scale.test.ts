import { describe, expect, it } from 'vitest'
import { computeScale, menuFontSize } from './scale'

describe('menuFontSize', () => {
  it('keeps font pixels whole at common Windows scaling, never below 16 px', () => {
    for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 3]) {
      const devicePixels = (menuFontSize(dpr) / 10) * dpr
      expect(devicePixels).toBeCloseTo(Math.round(devicePixels), 6)
      expect(menuFontSize(dpr)).toBeGreaterThanOrEqual(15.9)
      expect(menuFontSize(dpr)).toBeLessThanOrEqual(22)
    }
  })
})

describe('computeScale', () => {
  it('picks the largest integer scale of 320x180 that fits', () => {
    expect(computeScale(1280, 720)).toBe(4)
    expect(computeScale(1920, 1080)).toBe(6)
    expect(computeScale(1000, 700)).toBe(3)
  })
  it('counts device pixels, so every game pixel is the same size at 125% Windows scaling', () => {
    expect(computeScale(1536, 702, 1.25) * 1.25).toBe(4)
    expect(computeScale(1536, 864, 1.25) * 1.25).toBe(6)
    expect(computeScale(1440, 900, 2) * 2).toBe(9)
  })
  it('never goes below 1', () => {
    expect(computeScale(200, 100)).toBe(1)
  })
})
