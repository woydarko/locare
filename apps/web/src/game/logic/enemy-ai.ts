import { TUNING } from '../tuning'

export type Vec2 = { x: number; y: number }
export type EnemyKind = 'mossCrawler' | 'lanternWisp' | 'rustHound' | 'shieldGolem' | 'emberBat'
export type EnemyMode = 'idle' | 'chase' | 'keepDistance' | 'telegraph' | 'attack' | 'recover'
export type EnemyState = { kind: EnemyKind; mode: EnemyMode; modeSinceMs: number; pos: Vec2; lastAttackMs: number; attackDir: Vec2 }

const T = TUNING.enemies
/** Per-kind combat numbers; telegraph/HP/damage come from the GDD table via TUNING. */
export const ENEMY_STATS: Record<EnemyKind, { hp: number; damage: number; telegraphMs: number; speed: number; attackRange: number; attackMs: number; recoverMs: number; cooldownMs: number }> = {
  mossCrawler: { hp: T.mossCrawler.hp, damage: T.mossCrawler.damage, telegraphMs: T.mossCrawler.telegraphMs, speed: T.mossCrawler.speed, attackRange: 22, attackMs: 220, recoverMs: 600, cooldownMs: 0 },
  lanternWisp: { hp: T.lanternWisp.hp, damage: T.lanternWisp.damage, telegraphMs: T.lanternWisp.telegraphMs, speed: 35, attackRange: Infinity, attackMs: 100, recoverMs: 400, cooldownMs: T.lanternWisp.fireCooldownMs },
  rustHound: { hp: T.rustHound.hp, damage: T.rustHound.damage, telegraphMs: T.rustHound.telegraphMs, speed: T.rustHound.speed, attackRange: 64, attackMs: 260, recoverMs: 700, cooldownMs: 0 },
  emberBat: { hp: 1, damage: 1, telegraphMs: 400, speed: 55, attackRange: 44, attackMs: 220, recoverMs: 500, cooldownMs: 0 },
  shieldGolem: { hp: T.shieldGolem.hp, damage: T.shieldGolem.damage, telegraphMs: T.shieldGolem.telegraphMs, speed: 22, attackRange: 26, attackMs: 160, recoverMs: 900, cooldownMs: 0 },
}
const SPAWN_GRACE_MS = 600

export const spawnEnemy = (kind: EnemyKind, pos: Vec2, nowMs: number): EnemyState => ({ kind, mode: 'idle', modeSinceMs: nowMs, pos, lastAttackMs: -Infinity, attackDir: { x: 1, y: 0 } })

const dist = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y)
const dirTo = (a: Vec2, b: Vec2): Vec2 => { const d = dist(a, b) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d } }
const moveMode = (kind: EnemyKind): EnemyMode => (kind === 'lanternWisp' ? 'keepDistance' : 'chase')

/** Enemy state machine: idle -> chase | keepDistance -> telegraph -> attack -> recover. Damage only in `attack`. */
/** Lantern of Echoes (rented trinket) lengthens every telegraph by this much: the warning comes earlier, the attack never sooner. */
export const LANTERN_EXTRA_TELEGRAPH_MS = 150

export function enemyStep(e: EnemyState, ctx: { playerPos: Vec2; nowMs: number; lantern?: boolean }): EnemyState {
  const s = ENEMY_STATS[e.kind]
  const inMode = ctx.nowMs - e.modeSinceMs
  const to = (mode: EnemyMode, extra: Partial<EnemyState> = {}): EnemyState => ({ ...e, mode, modeSinceMs: ctx.nowMs, ...extra })
  switch (e.mode) {
    case 'idle':
      return inMode >= SPAWN_GRACE_MS ? to(moveMode(e.kind)) : e
    case 'chase':
    case 'keepDistance': {
      const ready = ctx.nowMs - e.lastAttackMs >= s.cooldownMs
      // The attack direction is locked when the telegraph starts, so the wind-up shows where it will land.
      return ready && dist(e.pos, ctx.playerPos) <= s.attackRange ? to('telegraph', { attackDir: dirTo(e.pos, ctx.playerPos) }) : e
    }
    case 'telegraph':
      return inMode >= s.telegraphMs + (ctx.lantern ? LANTERN_EXTRA_TELEGRAPH_MS : 0) ? to('attack', { lastAttackMs: ctx.nowMs }) : e
    case 'attack':
      return inMode >= s.attackMs ? to('recover') : e
    case 'recover':
      return inMode >= s.recoverMs ? to(moveMode(e.kind)) : e
  }
}

/** Velocity the enemy wants this frame (px/s). Still during telegraph and recover; dashes along the locked direction on attack. */
export function desiredVelocity(e: EnemyState, playerPos: Vec2): Vec2 {
  const s = ENEMY_STATS[e.kind]
  const d = dirTo(e.pos, playerPos)
  if (e.mode === 'chase' && e.kind === 'emberBat') {
    // Erratic flight: a sideways wobble on top of the chase.
    const w = Math.sin(e.modeSinceMs / 90 + e.pos.x) * 0.9
    return { x: (d.x - d.y * w) * s.speed, y: (d.y + d.x * w) * s.speed }
  }
  if (e.mode === 'chase') return { x: d.x * s.speed, y: d.y * s.speed }
  if (e.mode === 'keepDistance') {
    const gap = dist(e.pos, playerPos)
    const sign = gap < T.lanternWisp.keepDistance ? -1 : gap > T.lanternWisp.keepDistance + 30 ? 1 : 0
    return { x: d.x * s.speed * sign, y: d.y * s.speed * sign }
  }
  if (e.mode === 'attack' && (e.kind === 'mossCrawler' || e.kind === 'rustHound' || e.kind === 'emberBat')) {
    const lunge = e.kind === 'rustHound' ? 260 : e.kind === 'emberBat' ? 200 : 140
    return { x: e.attackDir.x * lunge, y: e.attackDir.y * lunge }
  }
  return { x: 0, y: 0 }
}

/** Shield Golem: a hit coming from within the frontal arc (blockArcDeg total, centred on facing) is blocked. */
export function frontalBlock(facing: Vec2, hitFrom: Vec2): boolean {
  const len = Math.hypot(hitFrom.x, hitFrom.y) * Math.hypot(facing.x, facing.y) || 1
  const cos = (facing.x * hitFrom.x + facing.y * hitFrom.y) / len
  return cos >= Math.cos(((T.shieldGolem.blockArcDeg / 2) * Math.PI) / 180)
}
