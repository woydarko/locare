import { ROOM_TEMPLATES } from '../rooms/templates'
import { TUNING } from '../tuning'
import type { EnemyKind } from './enemy-ai'

export type FloorName = 'Cellar' | 'Forge' | 'Reliquary'
export type RoomPlan = { template: number; waves: EnemyKind[][]; heart: 'none' | 'half' | 'full' }
export type RunPlan = { seed: number; floors: { name: FloorName; rooms: RoomPlan[] }[] }

/** Small seeded PRNG (mulberry32): same seed, same run. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const rollHeartDrop = (rng: () => number) => rng() < TUNING.floors.heartDropChance

const NAMES: FloorName[] = ['Cellar', 'Forge', 'Reliquary']
const POOL: EnemyKind[][] = [
  ['mossCrawler', 'mossCrawler', 'lanternWisp'],
  ['mossCrawler', 'lanternWisp', 'rustHound', 'rustHound', 'shieldGolem'],
  ['mossCrawler', 'lanternWisp', 'rustHound', 'shieldGolem', 'shieldGolem'],
]

/** Seeded run: 3 floors of rooms with 1-2 waves each; the last room before the boss always drops a full heart. */
export function buildRun(seed: number): RunPlan {
  const rng = mulberry32(seed)
  const int = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))
  const floors = NAMES.map((name, f) => {
    const [rLo, rHi] = TUNING.floors.roomsPerFloor[f]
    const [eLo, eHi] = TUNING.floors.enemiesPerRoom[f]
    const order = ROOM_TEMPLATES.map((_, i) => i)
    for (let i = order.length - 1; i > 0; i--) { const j = int(0, i); [order[i], order[j]] = [order[j], order[i]] }
    const rooms: RoomPlan[] = Array.from({ length: int(rLo, rHi) }, (_, r) => {
      const enemies = Array.from({ length: int(eLo, eHi) }, () => POOL[f][int(0, POOL[f].length - 1)])
      const split = enemies.length >= 4 && rng() < 0.6 ? Math.ceil(enemies.length / 2) : enemies.length
      const waves = split < enemies.length ? [enemies.slice(0, split), enemies.slice(split)] : [enemies]
      return { template: order[r % order.length], waves, heart: rollHeartDrop(rng) ? 'half' : 'none' }
    })
    return { name, rooms }
  })
  floors[2].rooms[floors[2].rooms.length - 1].heart = 'full'
  return { seed, floors }
}
