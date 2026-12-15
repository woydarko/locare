import { TILE, type Spot } from './map'

type Solid = readonly (readonly boolean[])[]
const HALF = 4 // the feet are a box of 8 x 5 px whose bottom centre is (x, y)
const TALL = 5

export const cell = (p: Spot) => ({ x: Math.floor(p.x / TILE), y: Math.floor((p.y - 2) / TILE) })
const closed = (solid: Solid, x: number, y: number) => solid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? true

export function blocked(solid: Solid, x: number, y: number) {
  return [x - HALF, x + HALF - 1].some((cx) => [y - TALL, y - 1].some((cy) => closed(solid, cx, cy)))
}

/** Moves the feet pixel by pixel, one axis at a time, so walking into a wall slides along it. */
export function moveFeet(solid: Solid, from: Spot, dx: number, dy: number): Spot {
  const p = { x: from.x, y: from.y }
  for (const [axis, d] of [['x', dx], ['y', dy]] as const) {
    for (let left = Math.abs(d); left > 0; left--) {
      const next = { ...p, [axis]: p[axis] + Math.sign(d) * Math.min(1, left) }
      if (blocked(solid, next.x, next.y)) break
      p[axis] = next[axis]
    }
  }
  return p
}

function clear(solid: Solid, a: Spot, b: Spot) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)
  for (let i = 1; i <= n; i++) if (blocked(solid, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false
  return true
}

const middle = (x: number, y: number): Spot => ({ x: x * TILE + TILE / 2, y: y * TILE + 11 })

/** Way points from `from` to `to`, or to the closest place the feet can reach. Empty when already there. */
export function findPath(solid: Solid, from: Spot, to: Spot): Spot[] {
  const cols = solid[0].length
  const start = cell(from)
  const cost = new Map<number, number>([[start.y * cols + start.x, 0]])
  const came = new Map<number, number>()
  const open = [start.y * cols + start.x]
  let best = open[0]
  const gap = (i: number) => { const m = middle(i % cols, Math.floor(i / cols)); return Math.hypot(m.x - to.x, m.y - to.y) }
  while (open.length) {
    // The map has under 1000 cells and this runs once per click: a plain scan is enough.
    let k = 0
    for (let i = 1; i < open.length; i++) if (cost.get(open[i])! < cost.get(open[k])!) k = i
    const i = open.splice(k, 1)[0]
    if (gap(i) < gap(best)) best = i
    const x = i % cols, y = Math.floor(i / cols)
    const free = (dx: number, dy: number) => solid[y + dy]?.[x + dx] === false
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!free(dx, dy) || (dx && dy && !(free(dx, 0) && free(0, dy)))) continue
      const j = i + dx + dy * cols
      const c = cost.get(i)! + Math.hypot(dx, dy)
      if (c >= (cost.get(j) ?? Infinity) - 1e-9) continue
      if (!cost.has(j)) open.push(j)
      cost.set(j, c)
      came.set(j, i)
    }
  }
  const points: Spot[] = []
  for (let i: number | undefined = best; i !== undefined; i = came.get(i)) points.unshift(middle(i % cols, Math.floor(i / cols)))
  if (!blocked(solid, to.x, to.y) && gap(best) < TILE) points.push({ x: to.x, y: to.y })
  // Cut the corners that the grid put in.
  const way: Spot[] = []
  for (let at = from, i = 0; i < points.length;) {
    let j = points.length - 1
    while (j > i && !clear(solid, at, points[j])) j--
    way.push((at = points[j]))
    i = j + 1
  }
  return way.filter((p) => Math.hypot(p.x - from.x, p.y - from.y) > 1)
}
