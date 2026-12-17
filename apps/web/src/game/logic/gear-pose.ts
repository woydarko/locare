export type SwingKind = 'slash' | 'heavy' | 'thrust' | 'cut'
type Pose = { deg: number; reach: number }
/** Poses of a held weapon during a hit: [ms after the press, degrees off the facing, pixels pushed out]. Looks only: the hit itself lands at once. */
const KEYS: Record<SwingKind, readonly (readonly [number, number, number])[]> = {
  slash: [[0, -110, 0], [30, -50, 2], [60, 45, 3], [90, 80, 2], [200, 88, 1]],
  heavy: [[0, -135, -2], [40, -120, -2], [70, -20, 4], [100, 85, 4], [130, 108, 3], [270, 112, 2]],
  thrust: [[0, 0, -8], [33, 0, -12], [66, 0, 6], [90, 0, 9], [180, 0, 7], [270, 0, -2]],
  cut: [[0, -75, -1], [25, -30, 4], [50, 40, 5], [75, 62, 3], [140, 66, 1]],
}

/** The pose `t` ms into a hit, or null once the weapon goes back to rest. */
export function swingPose(kind: SwingKind, t: number): Pose | null {
  const keys = KEYS[kind]
  const next = keys.findIndex(([ms]) => ms > t)
  if (next < 1) return null
  const [a, b] = [keys[next - 1], keys[next]]
  const k = (t - a[0]) / (b[0] - a[0])
  return { deg: a[1] + (b[1] - a[1]) * k, reach: a[2] + (b[2] - a[2]) * k }
}

/** A jagged line of whole pixels from a to b: the bolt of the Storm Spear. */
export function jagged(a: { x: number; y: number }, b: { x: number; y: number }, jag: number, rng: () => number = Math.random): { x: number; y: number }[] {
  const dx = b.x - a.x, dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const n = Math.max(2, Math.round(length / 8))
  const corners = Array.from({ length: n + 1 }, (_, i) => {
    const off = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * jag * (0.4 + 0.6 * rng())
    return { x: a.x + (dx * i) / n - (dy / length) * off, y: a.y + (dy * i) / n + (dx / length) * off }
  })
  const out: { x: number; y: number }[] = []
  for (let i = 0; i < n; i++) {
    const p = corners[i], q = corners[i + 1]
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y))))
    for (let s = 0; s < steps; s++) out.push({ x: Math.round(p.x + ((q.x - p.x) * s) / steps), y: Math.round(p.y + ((q.y - p.y) * s) / steps) })
  }
  out.push({ x: Math.round(b.x), y: Math.round(b.y) })
  return out
}
