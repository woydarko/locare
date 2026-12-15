/**
 * The village, drawn like rooms/templates.ts. One character is one 16 px tile.
 * Ground: . grass  , flowers  # cobble  = dirt road  ~ water  B jetty  x closed grass (forest floor nobody can reach)
 * Things: T tree  h hedge  f fence  r rock  L lamp post  C campfire  c crate  b barrel  v anvil  W well  N notice board
 * Buildings fill their footprint: G dungeon gate  A armory  M stall  K tinker's hut  H, I houses
 * People: g gatekeeper  k blacksmith  m merchant  t tinker
 */
export const VILLAGE = [
  'xTxTxTxTxTxTxTxTxTxxxxTxTxTxTxTxTxTxTxTx',
  'TxTxTxTxTxTxTxTxTxTxxTxTxTxTxTxTxTxTxTxT',
  'xTxTxTxTxT.TxTxTxTxxxxTxTxT.TxTxTxTxTxTx',
  'Tx.T.........TxTxTxxxxTxTxT...T.....T.xT',
  'xT..HHHH..,.r.TxxxxxxxxxxT..,...IIII..Tx',
  'Tx..HHHH.h,,..xTxxxxxxxxTx.....hIIIIh,xT',
  'xT,c.==..h..,T.rhxGGGGxhr.T.T....==..,Tx',
  'Tx...==......,..hrGGGGrh...,....,==...xT',
  'x....==..r.....hL=====gLh.......r==....x',
  'T....==.T......b.######...,N.....==..T.T',
  'x,...==........##########.......T==....x',
  'T.T..==...AAAA.##########..MMM...==..r.T',
  'x,...==..bAAAAk##########.mMMMc..==...,x',
  'T....==========####CC####==========....T',
  'x....==========##########==========....x',
  'T..ff..ff..LKKK.########.LWW...r.......T',
  'x..f,,,,f..hKKKt.######.b.h....~~~~~~~.x',
  'T..f,,,,f.......,.====.,r...~~~~~~~~~~.T',
  'x..f,,,,f..T......=========BBBBB~~~~~~.x',
  'T..ffffff.,...c...=========~~~~~~~~~~..T',
  'TxT.,.T....T..T.r.====.TT...~~~~~~~~.TxT',
  'xTxTxxTxTxTxxTxTxT====xTxTxTxTxTxTxTxTxT',
  'TxTxTxTxTxTxTxTxTx====TxTxTxTxTxTxTxTxTx',
]

export const TILE = 16
export const COLS = VILLAGE[0].length
export const ROWS = VILLAGE.length
export const WORLD = { width: COLS * TILE, height: ROWS * TILE }
/** Feet positions. After a run the player wakes up in front of the gate. */
export const SPAWN = { x: 320, y: 182 }
export const WAKE = { x: 320, y: 148 }

const WALKABLE = '.,#=B'
/** What lies under a thing when it is not grass. */
const GROUND: Record<string, string> = { G: '=', g: '=', C: '#', B: '~' }
const at = (x: number, y: number) => VILLAGE[y]?.[x]
const ground = (c: string) => ('.,#=~'.includes(c) ? c : GROUND[c] ?? '.')

/** solid[row][column]: what the player cannot walk through. */
export const SOLID = VILLAGE.map((row) => [...row].map((c) => !WALKABLE.includes(c)))

export type Spot = { x: number; y: number }
/** Feet of everything drawn with `c`: one per letter for tiles and people, one per footprint (bottom centre) for buildings. */
export function find(c: string): Spot[] {
  const cells = VILLAGE.flatMap((row, y) => [...row].flatMap((v, x) => (v === c ? [{ x, y }] : [])))
  if (!'GAMKHIWC'.includes(c)) return cells.map(({ x, y }) => ({ x: x * TILE + 8, y: (y + 1) * TILE - 2 }))
  const xs = cells.map((p) => p.x)
  return [{ x: ((Math.min(...xs) + Math.max(...xs) + 1) * TILE) / 2, y: (Math.max(...cells.map((p) => p.y)) + 1) * TILE }]
}

/** "", "-edge-n", "-corner-nw" or "-inner-nw": which border a ground tile needs, given which neighbours carry on with the same ground. */
export function border(same: (dx: number, dy: number) => boolean): string {
  const v = !same(0, -1) ? 'n' : !same(0, 1) ? 's' : ''
  const h = !same(-1, 0) ? 'w' : !same(1, 0) ? 'e' : ''
  if (v && h) return `corner-${v}${h}`
  if (v || h) return `edge-${v || h}`
  for (const [k, dx, dy] of [['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]] as const) if (!same(dx, dy)) return `inner-${k}`
  return ''
}

const pick = (x: number, y: number, n: number) => (((x * 73856093) ^ (y * 19349663)) >>> 4) % n

/** Name in tiles.json of the tile to draw at a cell. */
export function tileName(x: number, y: number): string {
  const c = at(x, y)
  const g = ground(c)
  // The map edge continues whatever is next to it, so roads leave the village.
  const same = (set: string) => (dx: number, dy: number) => { const n = at(x + dx, y + dy); return n === undefined || set.includes(ground(n)) }
  const run = (dx: number, dy: number) => at(x + dx, y + dy) === c
  if (c === 'B') return 'wood-bridge-h'
  if (c === 'r') return `rock-${pick(x, y, 2)}`
  if (c === 'f') {
    if (run(1, 0) && run(0, 1)) return 'fence-corner-nw'
    if (run(-1, 0) && run(0, 1)) return 'fence-corner-ne'
    if (run(1, 0) && run(0, -1)) return 'fence-corner-sw'
    if (run(-1, 0) && run(0, -1)) return 'fence-corner-se'
    return run(1, 0) || run(-1, 0) ? 'fence-h' : run(0, 1) || run(0, -1) ? 'fence-v' : 'fence-post'
  }
  if (c === 'h') return run(0, 1) || run(0, -1) ? 'hedge-v' : run(1, 0) && run(-1, 0) ? 'hedge-h' : run(1, 0) ? 'hedge-w' : run(-1, 0) ? 'hedge-e' : 'hedge-single'
  if (g === '~') { const b = border(same('~')).replace('edge-', '').replace('corner-', ''); return b ? `shore-${b}` : 'water-0' }
  if (g === '=') { const b = border((dx, dy) => same('=#')(dx, dy) || at(x + dx, y + dy) === 'B'); return `dirt-${b || 'center'}` }
  if (g === '#') return !same('=#')(0, -1) ? 'cobble-edge-n' : !same('=#')(0, 1) ? 'cobble-edge-s' : `cobble-${pick(x, y, 5) % 3}`
  if (g === ',') return `flowers-${pick(x, y, 2)}`
  return `grass-${pick(x, y, 7) % 4}`
}

export type Light = Spot & { radius: number; color: number; intensity: number; flicker: number }
const WARM = 0xf2a541
const near = (c: string, dx: number, dy: number, l: Omit<Light, 'x' | 'y'>): Light[] => find(c).map((p) => ({ x: p.x + dx, y: p.y + dy, ...l }))

/** Every light in the village. The four places to go are the brightest things in the night. */
export const LIGHTS: Light[] = [
  ...near('G', 0, -24, { radius: 92, color: 0x4fb3a9, intensity: 1, flicker: 0.15 }),
  ...near('C', 0, -8, { radius: 96, color: WARM, intensity: 1, flicker: 0.4 }),
  ...near('A', 14, -14, { radius: 72, color: 0xff8b73, intensity: 1, flicker: 0.4 }),
  ...near('M', 0, -22, { radius: 68, color: 0xf2c14e, intensity: 1, flicker: 0.15 }),
  ...near('K', 0, -16, { radius: 60, color: 0x8fd3ff, intensity: 0.9, flicker: 0.1 }),
  ...near('H', 0, -14, { radius: 48, color: WARM, intensity: 0.7, flicker: 0.1 }),
  ...near('I', 0, -14, { radius: 48, color: WARM, intensity: 0.7, flicker: 0.1 }),
  ...near('L', 0, -22, { radius: 56, color: WARM, intensity: 0.85, flicker: 0.25 }),
]
