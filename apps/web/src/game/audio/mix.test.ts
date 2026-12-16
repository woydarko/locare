import { describe, expect, it } from 'vitest'
import { approach, createGate, createStepper, emitterVolume, fadeGain, pickVariant, pickVoices } from './mix'

describe('mix', () => {
  it('approaches a target without overshooting, from both sides', () => {
    expect(approach(0, 1, 0.25)).toBe(0.25)
    expect(approach(0.9, 1, 0.25)).toBe(1)
    expect(approach(0.1, 0, 0.25)).toBe(0)
  })
  it('cross-fades at constant power', () => {
    for (const t of [0, 0.3, 0.5, 1]) expect(fadeGain(t) ** 2 + fadeGain(1 - t) ** 2).toBeCloseTo(1)
  })
  it('fades an emitter with distance: full close by, silent far away, never rising', () => {
    expect(emitterVolume(0)).toBe(1)
    expect(emitterVolume(20)).toBe(1)
    expect(emitterVolume(130)).toBe(0)
    expect(emitterVolume(9_999)).toBe(0)
    for (let d = 0; d < 140; d += 5) expect(emitterVolume(d + 5)).toBeLessThanOrEqual(emitterVolume(d))
  })
  it('gives voices to the loudest emitters only', () => {
    expect(pickVoices([0.1, 0.9, 0, 0.5, 0.7, 0.3], 4)).toEqual(new Set([1, 4, 3, 5]))
    expect(pickVoices([0, 0], 4).size).toBe(0)
  })
  it('never repeats a variant and reaches all of them', () => {
    for (const last of [1, 2, 3]) {
      const seen = [0, 0.4, 0.6, 0.999].map((r) => pickVariant(3, last, () => r))
      expect(seen).not.toContain(last)
      expect(new Set(seen).size).toBe(2)
    }
    expect(pickVariant(3, undefined, () => 0.999)).toBe(3)
    expect(pickVariant(1, 1)).toBe(1)
  })
  it('gates each key on its own clock', () => {
    const gate = createGate()
    expect(gate('hit', 0, 50)).toBe(true)
    expect(gate('hit', 49, 50)).toBe(false)
    expect(gate('kill', 49, 50)).toBe(true)
    expect(gate('hit', 50, 50)).toBe(true)
  })
  it('steps once per stride and ignores teleports', () => {
    const step = createStepper(20)
    const walk = (from: number, to: number) => { let n = 0; for (let x = from; x <= to; x += 2) if (step(x, 0)) n++; return n }
    expect(walk(0, 100)).toBe(5)
    expect(step(300, 0)).toBe(false)
    expect(walk(300, 316)).toBe(0)
  })
})
