import { describe, expect, it } from 'vitest'
import { HIT_STOP_MS, pitchJitter, shakeAmplitude } from './juice'

describe('juice', () => {
  it('never shakes when shake is off', () => {
    for (const kind of ['kill', 'hurt', 'boss'] as const) expect(shakeAmplitude(kind, 'off')).toBe(0)
  })
  it('orders kill < hurt < boss and halves them on low', () => {
    expect(shakeAmplitude('kill', 'full')).toBeLessThan(shakeAmplitude('hurt', 'full'))
    expect(shakeAmplitude('hurt', 'full')).toBeLessThan(shakeAmplitude('boss', 'full'))
    expect(shakeAmplitude('hurt', 'low')).toBeCloseTo(shakeAmplitude('hurt', 'full') / 2)
  })
  it('hit-stops 50 ms on hits and 90 ms on kills', () => {
    expect(HIT_STOP_MS).toEqual({ hit: 50, kill: 90 })
  })
  it('jitters pitch by at most 5%', () => {
    expect(pitchJitter(() => 0)).toBeCloseTo(0.95)
    expect(pitchJitter(() => 1)).toBeCloseTo(1.05)
  })
})
