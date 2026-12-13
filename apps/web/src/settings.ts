export type ShakeSetting = 'off' | 'low' | 'full'
export type Settings = { master: number; music: number; sfx: number; shake: ShakeSetting; flashes: boolean; alwaysShowPrompts: boolean }
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const KEY = 'locare-settings'
const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function defaultSettings(reducedMotion = prefersReducedMotion()): Settings {
  return { master: 1, music: 0.6, sfx: 0.8, shake: reducedMotion ? 'off' : 'full', flashes: !reducedMotion, alwaysShowPrompts: false }
}

const volume = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1

/** Reads settings; anything missing, mistyped or unparsable falls back to the defaults as a whole. */
export function loadSettings(storage: Storage = localStorage, reducedMotion = prefersReducedMotion()): Settings {
  const d = defaultSettings(reducedMotion)
  try {
    const s = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<Settings> | null
    if (!s || !volume(s.master) || !volume(s.music) || !volume(s.sfx) || !['off', 'low', 'full'].includes(s.shake as string) || typeof s.flashes !== 'boolean' || typeof s.alwaysShowPrompts !== 'boolean') return d
    return { master: s.master!, music: s.music!, sfx: s.sfx!, shake: s.shake!, flashes: s.flashes, alwaysShowPrompts: s.alwaysShowPrompts }
  } catch {
    return d
  }
}

export function saveSettings(s: Settings, storage: Storage = localStorage) {
  storage.setItem(KEY, JSON.stringify(s))
  current = s
  for (const fn of listeners) fn(s)
}

let current: Settings | null = null
const listeners = new Set<(s: Settings) => void>()
/** Live settings for the game (read on every shake/sound, so changes apply immediately). */
export const getSettings = () => (current ??= loadSettings())
export const onSettings = (fn: (s: Settings) => void) => { listeners.add(fn); return () => void listeners.delete(fn) }
