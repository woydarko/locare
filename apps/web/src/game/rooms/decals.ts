import type { MoodName } from '../fx/lighting-dungeon'

export type Decal = { kind: string; x: number; y: number; /** 0 to 1, picks the variant or the first frame. */ pick: number }

/** The first one is in every room of the floor; the rest are drawn from the bag. */
const BAG: Record<Exclude<MoodName, 'Boss'>, readonly string[]> = {
  Cellar: ['puddle', 'puddle', 'moss-patch', 'moss-patch', 'crack', 'crack', 'bones', 'rubble'],
  Forge: ['ember-crack', 'ember-crack', 'ember-crack', 'crack', 'crack', 'rubble', 'rubble', 'bones'],
  Reliquary: ['rune', 'rune', 'crack', 'crack', 'crack', 'rubble', 'rubble', 'rubble'],
}
const GAP = 3 // tiles between two decals

function shuffle<T>(list: T[], rng: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
  return list
}

/** 4 to 7 flat decorations for a room, or the boss hall's 4 runes. `free` says which tiles may carry one. Same rng, same room. */
export function placeDecals(mood: MoodName, free: (x: number, y: number) => boolean, rng: () => number): Decal[] {
  if (mood === 'Boss') return [[120, 56], [200, 56], [120, 120], [200, 120]].map(([x, y]) => ({ kind: 'rune', x, y, pick: rng() }))
  const [first, ...rest] = BAG[mood]
  const kinds = [first, ...shuffle(rest, rng)].slice(0, 4 + Math.floor(rng() * 4))
  const cells = shuffle(Array.from({ length: 18 * 9 }, (_, i) => ({ x: 1 + (i % 18), y: 1 + Math.floor(i / 18) })), rng)
    .filter((c) => free(c.x, c.y) && !(c.y === 5 && (c.x === 1 || c.x === 18))) // the steps before both doors stay clean
  const used: typeof cells = []
  const out: Decal[] = []
  for (const kind of kinds) {
    const wide = kind === 'puddle' // two tiles
    const c = cells.find((c) => used.every((u) => Math.hypot(u.x - c.x, u.y - c.y) >= GAP) && (!wide || (c.x < 18 && c.y !== 5 && free(c.x + 1, c.y))))
    if (!c) continue
    used.push(c)
    out.push({ kind, x: c.x * 16 + (wide ? 16 : 8), y: c.y * 16 + 8, pick: rng() })
  }
  return out
}
