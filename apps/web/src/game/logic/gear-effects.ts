import { TUNING } from '../tuning'

type Vec2 = { x: number; y: number }

/** Chain lightning targets: nearest first, within radius, excluding the struck enemy. */
export function chainTargets(originId: string, enemies: { id: string; pos: Vec2 }[], maxTargets: number, radius: number): string[] {
  const origin = enemies.find((e) => e.id === originId)?.pos
  if (!origin) return []
  return enemies
    .filter((e) => e.id !== originId)
    .map((e) => ({ id: e.id, d: Math.hypot(e.pos.x - origin.x, e.pos.y - origin.y) }))
    .filter((e) => e.d <= radius)
    .sort((a, b) => a.d - b.d)
    .slice(0, maxTargets)
    .map((e) => e.id)
}

/** Storm Spear: every Nth landed hit chains lightning, only while the rental is active. */
export function stormSpearHit(count: number, active: boolean): { count: number; chain: boolean } {
  if (!active) return { count: 0, chain: false }
  const next = count + 1
  return next >= TUNING.gear.stormSpear.chainEvery ? { count: 0, chain: true } : { count: next, chain: false }
}

/** Ember Keris: damage ticks an enemy takes standing in the dodge fire trail for its whole duration. */
export const fireTrailTicks = (durationMs: number, tickMs: number) => Math.floor(durationMs / tickMs)

/** Rattan Ward: while blocking, movement speed is multiplied by this. */
export const BLOCK_SPEED_MULTIPLIER = TUNING.gear.rattanWard.blockSpeedMultiplier

/** Rattan Ward reflects a projectile arriving inside the shield's frontal arc (blockArcDeg total). `projectileDir` is its travel direction. */
export function reflects(shieldFacing: Vec2, projectileDir: Vec2): boolean {
  const from = { x: -projectileDir.x, y: -projectileDir.y } // where it comes from
  const cos = (shieldFacing.x * from.x + shieldFacing.y * from.y) / ((Math.hypot(from.x, from.y) * Math.hypot(shieldFacing.x, shieldFacing.y)) || 1)
  return cos >= Math.cos(((TUNING.gear.rattanWard.blockArcDeg / 2) * Math.PI) / 180)
}
