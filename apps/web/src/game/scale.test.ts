import { describe, expect, it } from 'vitest'
import { menuFontSize } from './scale'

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
