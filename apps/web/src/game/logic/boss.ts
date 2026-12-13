import { TUNING } from '../tuning'

export type BossAttackKind = 'sweep' | 'charge' | 'ring' | 'summon'
export type BossAttack = { kind: BossAttackKind; startMs: number; windUpMs: number; activeMs: number; spawn?: number }

const B = TUNING.boss
export const bossPhase = (hp: number, maxHp: number): 1 | 2 | 3 => (hp < maxHp * B.phase3Below ? 3 : hp < maxHp * B.phase2Below ? 2 : 1)

/**
 * Vault Warden attack order (GDD fair-play rules): one attack at a time, each with a >= 400 ms wind-up,
 * then a recovery gap. Phase 2 adds a ring after each charge and one summon; phase 3 sweeps faster.
 */
export class BossScheduler {
  phase: 1 | 2 | 3 = 1
  private busyUntil: number
  private turn = 0
  private summoned = false
  private ringNext = false

  constructor(startMs: number) { this.busyUntil = startMs + 1_000 }

  next(nowMs: number): BossAttack | null {
    if (nowMs < this.busyUntil) return null
    const make = (kind: BossAttackKind, windUpMs: number, activeMs: number, spawn?: number): BossAttack => {
      const a: BossAttack = { kind, startMs: nowMs, windUpMs: Math.max(B.minWindUpMs, windUpMs), activeMs, ...(spawn ? { spawn } : {}) }
      this.busyUntil = nowMs + a.windUpMs + a.activeMs + (this.phase === 3 ? 500 : 800)
      return a
    }
    if (this.phase >= 2 && !this.summoned) { this.summoned = true; return make('summon', 600, 200, 2) }
    if (this.ringNext) { this.ringNext = false; return make('ring', 400, 100) }
    this.turn++
    if (this.turn % 2 === 0) {
      this.ringNext = this.phase >= 2
      return make('charge', 700, 600)
    }
    return make('sweep', this.phase === 3 ? 450 : 600, 250)
  }
}
