export type PadAction = 'attack' | 'dodge' | 'skill' | 'pause' | 'quit'
export type PadState = { move: { x: number; y: number }; held: Record<PadAction, boolean> }
type PadLike = { axes: readonly number[]; buttons: readonly { pressed: boolean }[] }

const DEAD_ZONE = 0.25
// Standard Gamepad mapping: 0 A/Cross, 1 B/Circle, 2 X/Square, 8 Back/Select, 9 Start.
const BUTTON: Record<PadAction, number> = { dodge: 0, skill: 1, attack: 2, quit: 8, pause: 9 }

export function readPad(p: PadLike): PadState {
  const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0
  const len = Math.hypot(x, y)
  const move = len < DEAD_ZONE ? { x: 0, y: 0 } : { x: x / len, y: y / len }
  const held = Object.fromEntries((Object.keys(BUTTON) as PadAction[]).map((a) => [a, !!p.buttons[BUTTON[a]]?.pressed])) as Record<PadAction, boolean>
  return { move, held }
}

/** Buttons that went down since the previous poll. */
export const padEdges = (prev: Record<PadAction, boolean> | undefined, now: Record<PadAction, boolean>) =>
  Object.fromEntries((Object.keys(now) as PadAction[]).map((a) => [a, now[a] && !prev?.[a]])) as Record<PadAction, boolean>

/** First connected gamepad, or null (no Gamepad API, nothing plugged in). */
export function firstPad(): PadLike | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null
  return navigator.getGamepads().find((g) => g?.connected) ?? null
}
