// Pure rules of the mix; sound.ts applies them to Phaser sounds.

/** Moves `level` towards `target` by at most `step`. */
export const approach = (level: number, target: number, step: number) => (level < target ? Math.min(target, level + step) : Math.max(target, level - step))

/** Equal-power fade: two sounds crossing over keep the same loudness in the middle. */
export const fadeGain = (level: number) => Math.sin((level * Math.PI) / 2)

const NEAR = 20
const FAR = 130
/** Volume of a loop `distance` game pixels from the listener: full up close, silent from 130. */
export function emitterVolume(distance: number) {
  const t = Math.min(1, Math.max(0, (distance - NEAR) / (FAR - NEAR)))
  return (1 - t) ** 2
}

/** Indexes of the loudest emitters that may sound, at most `max`; silent ones never take a voice. */
export function pickVoices(volumes: number[], max: number): Set<number> {
  return new Set(volumes.map((v, i) => ({ v, i })).filter((e) => e.v > 0).sort((a, b) => b.v - a.v).slice(0, max).map((e) => e.i))
}

/** 1-based variant that differs from the last one played. */
export function pickVariant(count: number, last = 0, rng: () => number = Math.random) {
  if (count < 2) return 1
  const others = last ? count - 1 : count
  const n = 1 + Math.min(others - 1, Math.floor(rng() * others))
  return last && n >= last ? n + 1 : n
}

/** Lets a key through again only `gapMs` after the last time it passed. */
export function createGate() {
  const last = new Map<string, number>()
  return (key: string, now: number, gapMs: number) => {
    if (now - (last.get(key) ?? -Infinity) < gapMs) return false
    last.set(key, now)
    return true
  }
}

/** True once per `stride` pixels walked. A jump (new room, the end of a dodge-roll) is not walking. */
export function createStepper(stride: number, jump = 12) {
  let last: { x: number; y: number } | null = null
  let walked = 0
  return (x: number, y: number) => {
    const d = last ? Math.hypot(x - last.x, y - last.y) : 0
    last = { x, y }
    if (d > jump) return false
    walked += d
    if (walked < stride) return false
    walked %= stride
    return true
  }
}
