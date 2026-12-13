import { describe, expect, it } from 'vitest'
import { computeScale } from './scale'

describe('computeScale', () => {
  it('picks the largest integer scale of 320x180 that fits', () => {
    expect(computeScale(1280, 720)).toBe(4)
    expect(computeScale(1920, 1080)).toBe(6)
    expect(computeScale(1000, 700)).toBe(3)
  })
  it('never goes below 1', () => {
    expect(computeScale(200, 100)).toBe(1)
  })
})
