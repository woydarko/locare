/**
 * The village, drawn like rooms/templates.ts. One character is one 16 px tile.
 * Ground: . grass  , flowers  # cobble  = dirt road  ~ water  B jetty  x closed grass (forest floor nobody can reach)
 * Things: T tree  O autumn tree  h hedge (runs, corners, single bush)  f fence  r rock  L lamp post  C campfire  c crate  b barrel  v anvil  W well  N notice board
 * Buildings fill their footprint: G dungeon gate  A armory  M stall  K tinker's hut  H, I houses
 * People: g gatekeeper  k blacksmith  m merchant  t tinker
 */
export const VILLAGE = [
  'xTxTxTxTxTxTxTxTxTxxxxTxTxTxTxTxTxTxTxTx',
  'TxTxTxTxTxTxTxTxTxTxxTxTxTxTxTxTxTxTxTxT',
  'xTxTxTxTxT.TxTxTxTxxxxTxTxT.TxTxTxTxTxTx',
  'Tx.T.........TxTxTxxxxTxTxT...O.....T.xT',
  'xT..HHHH..,.r.TxxxxxxxxxxT..,...IIII..Ox',
  'Ox..HHHH.,,,..xThxxxxxxhTx....hhIIIIhhxT',
  'xT,c.==.....,T.rhxGGGGxhr.O.T....==..,Tx',
  'Tx...==......,..hxGGGGxh...,....,==...xT',
  'x....==..h.....L.======gL.......r==....x',
  'T....==.O......b.######...,N.....==..T.T',
  'x,...==........##########.......O==....x',
  'T.T..==...AAAA.##########..MMM...==..r.T',
  'x,...==..bAAAA.k#########m.MMMc..==...,x',
  'T....==========####CC####==========....T',
  'x....==========##########==========....x',
  'T..hh..hh..LKKK.########.LWW...h.......T',
  'x..h,,,,h...KKK.t######.bhh....~~~~~~~.x',
  'T..h,,,,h.......,.====.,r...~~~~~~~~~~.T',
  'x..h,,,,h..O......=========BBBBB~~~~~~.x',
  'T..hhhhhh.,...c...=========~~~~~~~~~~..T',
  'TxT.,.T....T..T.r.====.OT...~~~~~~~~.TxT',
  'xTxTxxTxTxTxxTxTxT====xTxTxTxTxTxTxTxTxT',
  'TxTxTxTxTxTxTxTxTx====TxTxTxTxTxTxTxTxTx',
]

export const TILE = 16
export const COLS = VILLAGE[0].length
export const ROWS = VILLAGE.length
export const WORLD = { width: COLS * TILE, height: ROWS * TILE }
/** Feet positions. After a run the player wakes up before the gate, out of reach of the gatekeeper: a stray key press must not start a new run. */
export const SPAWN = { x: 320, y: 182 }
export const WAKE = { x: 320, y: 174 }

const WALKABLE = '.,#=B'
/** What lies under a thing when it is not grass. */
const GROUND: Record<string, string> = { G: '=', g: '=', k: '#', C: '#', B: '~' }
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
  if (c === 'r') return 'rock-0'
  if (c === 'f') {
    if (run(1, 0) && run(0, 1)) return 'fence-corner-nw'
    if (run(-1, 0) && run(0, 1)) return 'fence-corner-ne'
    if (run(1, 0) && run(0, -1)) return 'fence-corner-sw'
    if (run(-1, 0) && run(0, -1)) return 'fence-corner-se'
    return run(1, 0) || run(-1, 0) ? 'fence-h' : run(0, 1) || run(0, -1) ? 'fence-v' : 'fence-post'
  }
  if (c === 'h') { // a hedge tile is named after its closed side, so the side opposite its neighbour
    const v = run(0, -1) ? (run(0, 1) ? 'v' : 's') : run(0, 1) ? 'n' : ''
    const h = run(-1, 0) ? (run(1, 0) ? 'h' : 'e') : run(1, 0) ? 'w' : ''
    return v && h ? `hedge-corner-${v}${h}` : `hedge-${v || h || 'single-flower'}`
  }
  if (g === '~') { const b = border(same('~')).replace('edge-', '').replace('corner-', ''); return b ? `shore-${b}` : 'water-0' }
  if (g === '=') { const b = border((dx, dy) => same('=#')(dx, dy) || at(x + dx, y + dy) === 'B'); return `dirt-${b || 'center'}` }
  if (g === '#') return !same('=#')(0, -1) ? 'cobble-edge-n' : !same('=#')(0, 1) ? 'cobble-edge-s' : `cobble-${pick(x, y, 5) % 3}`
  if (g === ',') return `flowers-${pick(x, y, 2)}`
  return `grass-${Math.max(0, pick(x, y, 11) - 6)}` // mostly plain, or the meadow flickers like rain
}

/** Marks on the ground: frame in decals.json and centre. Nothing here blocks the way. */
export const DECALS: [string, number, number][] = [
  ['puddle-0', 158, 226], ['puddle-0', 350, 160],
  ['crack-0', 294, 172], ['crack-1', 366, 206], ['crack-2', 284, 246], ['crack-0', 344, 258],
  ['moss-patch-0', 262, 212], ['moss-patch-1', 374, 246], ['rubble-0', 298, 138],
  ['flower-patch-0', 424, 132], ['flower-patch-1', 212, 140], ['flower-patch-0', 126, 186], ['flower-patch-1', 504, 196], ['flower-patch-0', 470, 262], ['flower-patch-1', 162, 292],
]

export type Light = Spot & { radius: number; color: number; intensity: number; flicker: number }
const near = (c: string, dx: number, dy: number, radius: number, color: number, intensity: number, flicker: number): Light[] =>
  find(c).map((p) => ({ x: p.x + dx, y: p.y + dy, radius, color, intensity, flicker }))

/** Every light in the village, measured from the foot of what carries it. The four places to go are the brightest things in the night. */
export const LIGHTS: Light[] = [
  ...near('G', 0, -20, 120, 0x58d8cc, 1.15, 0.25), // portal
  ...near('G', -40, -42, 34, 0xffc8a0, 0.7, 0), // banners
  ...near('G', 40, -42, 34, 0xffc8a0, 0.7, 0),
  ...near('C', 0, -8, 130, 0xffb04a, 0.75, 1), // campfire
  ...near('A', 15, -8, 76, 0xff9a50, 0.9, 1), // forge
  ...near('A', -22, -20, 40, 0xffc060, 0.7, 0.1), // window
  ...near('M', 0, -20, 84, 0xffd080, 1, 0.25), // counter
  ...near('K', -10, -15, 58, 0x8fd3ff, 0.8, 0.1), // workshop window
  ...near('K', 6, -7, 56, 0xffc860, 0.35, 0.2),
  ...near('H', -14, -15, 44, 0xffb450, 0.8, 0.1),
  ...near('H', 14, -15, 44, 0xffb450, 0.8, 0.1),
  ...near('I', 7, -11, 50, 0xffb450, 0.9, 0.1),
  ...near('L', 0, -23, 80, 0xffb868, 0.5, 0.5), // street lamps
]
/** How much a tile holds back light. Low walls and trees let some past: this is a picture, not a floor plan. */
export const opacity = (x: number, y: number) => (({ T: 0.35, O: 0.35, G: 0.5, A: 0.5, K: 0.5, H: 0.5, I: 0.5, M: 0.3, W: 0.4, h: 0.3, b: 0.3, c: 0.3 }) as Record<string, number>)[VILLAGE[y][x]] ?? 0
