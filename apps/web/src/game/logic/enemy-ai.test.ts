import { describe, expect, it } from 'vitest'
import { ENEMY_STATS, desiredVelocity, enemyStep, frontalBlock, spawnEnemy, type EnemyKind, type EnemyState } from './enemy-ai'

const TELEGRAPH: Record<EnemyKind, number> = { mossCrawler: 500, lanternWisp: 600, rustHound: 450, shieldGolem: 600, emberBat: 400 }

/** Steps an enemy next to the player for `ms`, returning every mode change. */
function simulate(kind: EnemyKind, ms: number, player = { x: 10, y: 0 }) {
  let e: EnemyState = spawnEnemy(kind, { x: 0, y: 0 }, 0)
  const changes: { mode: string; at: number }[] = []
  for (let t = 0; t <= ms; t += 16) {
    const next = enemyStep(e, { playerPos: player, nowMs: t })
    if (next.mode !== e.mode) changes.push({ mode: next.mode, at: t })
    e = next
  }
  return changes
}

describe('enemyStep', () => {
  it.each(Object.keys(TELEGRAPH) as EnemyKind[])('%s always telegraphs for its full duration before attacking', (kind) => {
    const changes = simulate(kind, 10_000)
    const attacks = changes.filter((c) => c.mode === 'attack')
    expect(attacks.length).toBeGreaterThan(0)
    for (const a of attacks) {
      const i = changes.indexOf(a)
      expect(changes[i - 1].mode).toBe('telegraph')
      expect(a.at - changes[i - 1].at).toBeGreaterThanOrEqual(TELEGRAPH[kind])
    }
  })

  it('lantern wisp fires at most once per 3 s', () => {
    const attacks = simulate('lanternWisp', 10_000, { x: 70, y: 0 }).filter((c) => c.mode === 'attack')
    expect(attacks.length).toBeLessThanOrEqual(4)
    for (let i = 1; i < attacks.length; i++) expect(attacks[i].at - attacks[i - 1].at).toBeGreaterThanOrEqual(3_000)
  })

  it('lantern wisp backs away from a close player and approaches a far one', () => {
    const wisp = { ...spawnEnemy('lanternWisp', { x: 0, y: 0 }, 0), mode: 'keepDistance' as const }
    expect(desiredVelocity(wisp, { x: 20, y: 0 }).x).toBeLessThan(0)
    expect(desiredVelocity(wisp, { x: 200, y: 0 }).x).toBeGreaterThan(0)
  })

  it('does not move while telegraphing (the wind-up is readable)', () => {
    const e = { ...spawnEnemy('mossCrawler', { x: 0, y: 0 }, 0), mode: 'telegraph' as const }
    expect(desiredVelocity(e, { x: 50, y: 0 })).toEqual({ x: 0, y: 0 })
  })

  it('has HP 3 / 2 / 4 / 8', () => {
    expect([ENEMY_STATS.mossCrawler.hp, ENEMY_STATS.lanternWisp.hp, ENEMY_STATS.rustHound.hp, ENEMY_STATS.shieldGolem.hp]).toEqual([3, 2, 4, 8])
  })
})

describe('frontalBlock (Shield Golem)', () => {
  const facing = { x: 1, y: 0 }
  it('blocks hits from the front', () => {
    expect(frontalBlock(facing, { x: 1, y: 0 })).toBe(true)
    expect(frontalBlock(facing, { x: 1, y: 0.5 })).toBe(true) // ~27 degrees
  })
  it('takes hits from the side and behind', () => {
    expect(frontalBlock(facing, { x: 0.5, y: 1 })).toBe(false) // ~63 degrees
    expect(frontalBlock(facing, { x: -1, y: 0 })).toBe(false)
  })
})

describe('Lantern of Echoes', () => {
  it('lengthens every telegraph by 150 ms (warning comes earlier, attack never sooner)', () => {
    let e: EnemyState = { ...spawnEnemy('mossCrawler', { x: 0, y: 0 }, 0), mode: 'telegraph', modeSinceMs: 0 }
    e = enemyStep(e, { playerPos: { x: 10, y: 0 }, nowMs: 600, lantern: true })
    expect(e.mode).toBe('telegraph')
    e = enemyStep(e, { playerPos: { x: 10, y: 0 }, nowMs: 650, lantern: true })
    expect(e.mode).toBe('attack')
  })
})
