import { describe, expect, it } from 'vitest'
import { isInvulnerable, nextCombo, tryDodge, type DodgeState } from './combat'

describe('isInvulnerable', () => {
  const dodgeAt = (t: number) => ({ dodgeStartMs: t, hurtAtMs: -Infinity })
  it('uses dodge i-frames 50-250 ms after dodge start', () => {
    expect(isInvulnerable(dodgeAt(1000), 1040)).toBe(false)
    expect(isInvulnerable(dodgeAt(1000), 1100)).toBe(true)
    expect(isInvulnerable(dodgeAt(1000), 1260)).toBe(false)
  })
  it('is invulnerable for 800 ms after being hurt', () => {
    const p = { dodgeStartMs: -Infinity, hurtAtMs: 5000 }
    expect(isInvulnerable(p, 5799)).toBe(true)
    expect(isInvulnerable(p, 5801)).toBe(false)
  })
})

describe('nextCombo', () => {
  it('deals 1, 1, 2 then wraps to the first hit', () => {
    let step: 0 | 1 | 2 = 0
    const dmg: number[] = []
    for (let i = 0; i < 4; i++) {
      const r = nextCombo(step, 100)
      dmg.push(r.damage)
      step = r.step
    }
    expect(dmg).toEqual([1, 1, 2, 1])
  })
  it('resets after a gap above 500 ms', () => {
    expect(nextCombo(2, 600)).toEqual({ step: 1, damage: 1 })
  })
})

describe('dodge charges (Wind Sandals)', () => {
  const run = (times: number[], sandals: boolean) => {
    let s: DodgeState = { lastDodgeMs: -Infinity, extraSpent: false }
    return times.map((t) => { const r = tryDodge(s, t, sandals); s = r.state; return r.ok })
  }
  it('without sandals: one dodge per duration + cooldown (750 ms)', () => {
    expect(run([0, 400, 760], false)).toEqual([true, false, true])
  })
  it('with sandals: exactly one extra dodge before the cooldown ends', () => {
    expect(run([0, 400, 600, 1_200, 1_500], true)).toEqual([true, true, false, true, true])
  })
})
