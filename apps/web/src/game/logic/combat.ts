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
