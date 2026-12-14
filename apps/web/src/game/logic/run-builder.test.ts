import { describe, expect, it } from 'vitest'
import { buildRun, mulberry32, rollHeartDrop } from './run-builder'
import { ROOM_TEMPLATES } from '../rooms/templates'
import { ENEMY_STATS } from './enemy-ai'

describe('buildRun', () => {
  it('is deterministic per seed', () => {
    expect(buildRun(42)).toEqual(buildRun(42))
  })

  it('differs between two seeds', () => {
    const order = (s: number) => buildRun(s).floors.flatMap((f) => f.rooms.map((r) => r.template))
    expect(order(1)).not.toEqual(order(2))
  })

  it('keeps room and enemy counts in range for 100 seeds', () => {
    const rooms = [[4, 5], [5, 5], [5, 6]]
    const enemies = [[3, 5], [4, 7], [5, 8]]
    for (let seed = 0; seed < 100; seed++) {
      const run = buildRun(seed)
      expect(run.floors.map((f) => f.name)).toEqual(['Cellar', 'Forge', 'Reliquary'])
      run.floors.forEach((f, i) => {
        expect(f.rooms.length).toBeGreaterThanOrEqual(rooms[i][0])
        expect(f.rooms.length).toBeLessThanOrEqual(rooms[i][1])
        for (const r of f.rooms) {
          const n = r.waves.flat().length
          expect(n).toBeGreaterThanOrEqual(enemies[i][0])
          expect(n).toBeLessThanOrEqual(enemies[i][1])
          expect(r.waves.length).toBeGreaterThanOrEqual(1)
          expect(r.waves.length).toBeLessThanOrEqual(2)
          expect(r.template).toBeLessThan(ROOM_TEMPLATES.length)
          if (i === 0) expect(r.waves.flat().every((k) => k === 'mossCrawler' || k === 'lanternWisp')).toBe(true)
        }
      })
    }
  })

  it('always puts a full heart in the last room before the boss', () => {
    for (let seed = 0; seed < 100; seed++) {
      const last = buildRun(seed).floors[2].rooms.at(-1)!
      expect(last.heart).toBe('full')
    }
  })
})

describe('Ember Bat swarm', () => {
  it('appears only on floor 3, always as swarms of 3 bats with 1 HP each', () => {
    let swarms = 0
    for (let seed = 0; seed < 100; seed++) {
      const run = buildRun(seed)
      expect(run.floors.slice(0, 2).flatMap((f) => f.rooms.flatMap((r) => r.waves.flat())).includes('emberBat')).toBe(false)
      for (const r of run.floors[2].rooms) for (const w of r.waves) {
        const bats = w.filter((k) => k === 'emberBat').length
        expect(bats % 3).toBe(0)
        swarms += bats / 3
      }
    }
    expect(swarms).toBeGreaterThan(0)
    expect(ENEMY_STATS.emberBat.hp).toBe(1)
  })
})

describe('rollHeartDrop', () => {
  it('drops at 25%', () => {
    expect(rollHeartDrop(() => 0.24)).toBe(true)
    expect(rollHeartDrop(() => 0.25)).toBe(false)
  })
  it('is roughly 25% over many rolls', () => {
    const rng = mulberry32(7)
    let n = 0
    for (let i = 0; i < 10_000; i++) if (rollHeartDrop(rng)) n++
    expect(n / 10_000).toBeGreaterThan(0.22)
    expect(n / 10_000).toBeLessThan(0.28)
  })
})

describe('ROOM_TEMPLATES', () => {
  it('has 15 templates of 20x11 tiles with walls on the border and open west/east doors', () => {
    expect(ROOM_TEMPLATES).toHaveLength(15)
    for (const t of ROOM_TEMPLATES) {
      expect(t).toHaveLength(11)
      for (const row of t) expect(row).toHaveLength(20)
      expect(t[0]).toBe('#'.repeat(20))
      expect(t[10]).toBe('#'.repeat(20))
      expect(t[5][0]).toBe('W')
      expect(t[5][19]).toBe('E')
    }
  })
})
