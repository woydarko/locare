import { TUNING } from '../tuning'

export type PlayerTimers = { dodgeStartMs: number; hurtAtMs: number }

/** Dodge i-frames (50-250 ms after dodge start) or hurt invulnerability (800 ms). */
export function isInvulnerable(p: PlayerTimers, nowMs: number): boolean {
  const { iFramesStartMs, iFramesEndMs } = TUNING.player.dodge
  const sinceDodge = nowMs - p.dodgeStartMs
  if (sinceDodge >= iFramesStartMs && sinceDodge <= iFramesEndMs) return true
  return nowMs - p.hurtAtMs < TUNING.player.hurtInvulnMs
}

/** Vault Blade 3-hit combo: damages 1, 1, 2; a gap longer than comboResetMs restarts it. */
export function nextCombo(step: 0 | 1 | 2, sinceLastSwingMs: number): { step: 0 | 1 | 2; damage: 1 | 2 } {
  const { damages, comboResetMs } = TUNING.player.vaultBlade
  const current = sinceLastSwingMs > comboResetMs ? 0 : step
  return { step: ((current + 1) % 3) as 0 | 1 | 2, damage: damages[current] }
}

export type DodgeState = { lastDodgeMs: number; extraSpent: boolean }

/** Dodge gate: one dodge per duration + cooldown; Wind Sandals allow one extra dodge during the cooldown. */
export function tryDodge(s: DodgeState, nowMs: number, sandals: boolean): { ok: boolean; state: DodgeState } {
  const { durationMs, cooldownMs } = TUNING.player.dodge
  const since = nowMs - s.lastDodgeMs
  if (since > durationMs + cooldownMs) return { ok: true, state: { lastDodgeMs: nowMs, extraSpent: false } }
  if (sandals && !s.extraSpent && since >= durationMs) return { ok: true, state: { lastDodgeMs: nowMs, extraSpent: true } }
  return { ok: false, state: s }
}
