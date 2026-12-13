import { describe, expect, it } from 'vitest'
import { BossScheduler, bossPhase, type BossAttack } from './boss'

describe('bossPhase', () => {
  it('changes below 60% and 25% of max HP', () => {
    expect(bossPhase(60, 60)).toBe(1)
    expect(bossPhase(37, 60)).toBe(1)
    expect(bossPhase(35, 60)).toBe(2)
    expect(bossPhase(14, 60)).toBe(3)
  })
})

function simulate(phaseAt: (t: number) => 1 | 2 | 3, ms = 10_000) {
  const s = new BossScheduler(0)
  const attacks: BossAttack[] = []
  for (let t = 0; t <= ms; t += 16) {
    s.phase = phaseAt(t)
    const a = s.next(t)
    if (a) attacks.push(a)
  }
  return attacks
}

describe('BossScheduler', () => {
  it('never starts an attack while one is active (10,000 ms, all phases)', () => {
    const attacks = simulate((t) => (t < 3_000 ? 1 : t < 7_000 ? 2 : 3))
    expect(attacks.length).toBeGreaterThan(5)
    for (let i = 1; i < attacks.length; i++) {
      const prev = attacks[i - 1]
      expect(attacks[i].startMs).toBeGreaterThanOrEqual(prev.startMs + prev.windUpMs + prev.activeMs)
    }
  })

  it('gives every attack a wind-up of at least 400 ms', () => {
    for (const a of simulate((t) => (t < 3_000 ? 1 : t < 7_000 ? 2 : 3))) expect(a.windUpMs).toBeGreaterThanOrEqual(400)
  })

  it('summons exactly 2 Moss Crawlers once, in phase 2', () => {
    const summons = simulate(() => 2).filter((a) => a.kind === 'summon')
    expect(summons).toHaveLength(1)
    expect(summons[0].spawn).toBe(2)
    expect(simulate(() => 1).some((a) => a.kind === 'summon')).toBe(false)
  })

  it('follows every charge with a projectile ring from phase 2', () => {
    const attacks = simulate(() => 2, 20_000)
    attacks.forEach((a, i) => { if (a.kind === 'charge' && i + 1 < attacks.length) expect(attacks[i + 1].kind).toBe('ring') })
    expect(simulate(() => 1).some((a) => a.kind === 'ring')).toBe(false)
  })

  it('sweeps faster in phase 3', () => {
    const p1 = simulate(() => 1).find((a) => a.kind === 'sweep')!
    const p3 = simulate(() => 3).find((a) => a.kind === 'sweep')!
    expect(p3.windUpMs).toBeLessThan(p1.windUpMs)
  })
})
