import type Phaser from 'phaser'
import { getSettings } from '../../settings'
import { pitchJitter } from '../fx/juice'
import { approach, createGate, createStepper, emitterVolume, fadeGain, pickVariant, pickVoices } from './mix'

/** One-shots and how many variants each has: sfx-<key>.ogg, or sfx-<key>-1.ogg, -2... picked at random. Made by tools/sfx/generate.mjs. */
const SFX = {
  swing: 2, hit: 2, 'hit-stone': 2, kill: 1, hurt: 1, dodge: 1, lightning: 1, reflect: 1, telegraph: 1,
  'crawler-skitter': 1, 'wisp-cast': 1, 'hound-growl': 1, 'golem-slam': 1, 'bat-flap': 1,
  'warden-roar': 1, 'warden-slam': 1, 'warden-death': 1,
  'footstep-stone': 3, 'footstep-grass': 3, 'door-lock': 1, 'door-open': 1, pickup: 1, coin: 1,
  'rental-start': 1, 'rental-end': 1, 'room-clear': 1, victory: 1, defeat: 1,
  'ui-move': 1, 'ui-confirm': 1, 'ui-back': 1, 'ui-open': 1, interact: 1,
  'voice-blacksmith': 1, 'voice-merchant': 1, 'voice-gatekeeper': 1, 'voice-tinker': 1, 'cat-meow': 1,
} as const
export type SfxKey = keyof typeof SFX
export type AmbienceKey = 'amb-village-night' | 'amb-cellar' | 'amb-forge' | 'amb-reliquary'
export type EmitterKey = 'fire-crackle' | 'portal-hum'
export type MusicKey = 'music-dungeon' | 'music-boss' | 'music-boss-phase3'
export type Surface = 'stone' | 'grass'

const filesOf = (key: SfxKey) => (SFX[key] === 1 ? [`sfx-${key}`] : Array.from({ length: SFX[key] }, (_, i) => `sfx-${key}-${i + 1}`))
const FIRST_KEYS: SfxKey[] = ['footstep-grass', 'ui-move', 'ui-confirm', 'ui-back', 'ui-open', 'interact', 'voice-blacksmith', 'voice-merchant', 'voice-gatekeeper', 'voice-tinker', 'cat-meow']
/** Loaded before the village appears. */
export const FIRST_SCREEN = ['amb-village-night', 'fire-crackle', 'portal-hum', ...FIRST_KEYS.flatMap(filesOf)]
/** Loaded in the background afterwards: one-shots first, then the long loops. */
export const LATER = [
  (Object.keys(SFX) as SfxKey[]).filter((k) => !FIRST_KEYS.includes(k)).flatMap(filesOf),
  ['amb-cellar', 'amb-forge', 'amb-reliquary', 'music-dungeon', 'music-boss', 'music-boss-phase3'],
]
const url = (file: string) => `/assets/audio/${file}.ogg`

/** A scene or the game itself: both reach the same sound manager and cache. */
type Host = Pick<Phaser.Game, 'sound' | 'cache'>
type Sound = Phaser.Sound.BaseSound & Partial<Pick<Phaser.Sound.WebAudioSound, 'setVolume' | 'setPan' | 'seek' | 'volume'>>
const contextOf = (h: Host) => (h.sound as Partial<Phaser.Sound.WebAudioSoundManager>).context

let game: Phaser.Game | undefined
const ASLEEP_MS = 100

export function preloadAudio(scene: Phaser.Scene) {
  const g = scene.game
  game = g
  for (const f of FIRST_SCREEN) scene.load.audio(f, url(f))
  scene.load.once('complete', () => void loadLater(g))
  g.events.on('step', (_time: number, delta: number) => mix(g, delta))
  // The game loop sleeps behind menus; fades, the volume sliders and Phaser's own loop restarts must go on.
  const asleep = setInterval(() => { if (!g.loop.running) { (g.sound as unknown as { update: (t: number, d: number) => void }).update(0, ASLEEP_MS); mix(g, ASLEEP_MS) } }, ASLEEP_MS)
  g.events.once('destroy', () => { clearInterval(asleep); if (game === g) { beds.clear(); emitters.clear(); game = undefined } })
}

/** Not a scene loader: that one drops its queue when the player leaves the scene. */
async function loadLater(g: Phaser.Game) {
  const load = async (f: string) => {
    // A missing or undecodable file (e.g. OGG on old Safari) means silence, never a crash.
    try { g.cache.audio.add(f, await contextOf(g)!.decodeAudioData(await (await fetch(url(f))).arrayBuffer())) } catch { /* silent */ }
  }
  for (const group of LATER) await Promise.all(group.map(load))
}

const DEFAULT_GAP_MS = 45 // several hits in one frame are one sound, not a louder one
const GAP_MS: Partial<Record<SfxKey, number>> = { kill: 80, lightning: 150, telegraph: 120, 'warden-roar': 1_000, 'crawler-skitter': 200, 'wisp-cast': 150, 'hound-growl': 250, 'golem-slam': 150, 'bat-flap': 200, coin: 400, 'footstep-stone': 120, 'footstep-grass': 120 }
/** Big moments push the music down for this long. */
const DUCK_MS: Partial<Record<SfxKey, number>> = { 'warden-roar': 2_000, 'warden-death': 2_500, victory: 2_800, defeat: 2_800 }
const gate = createGate()
const lastVariant = new Map<SfxKey, number>()

/** One-shot sound with +-5% pitch and a random variant; silent at volume 0. */
export function sfx(host: Host, key: SfxKey, gain = 1) {
  const s = getSettings()
  const volume = s.master * s.sfx * gain
  const context = contextOf(host)
  // A suspended context (no gesture yet, window in the background) would queue every sound and play them all at once later.
  if (volume <= 0 || (context && context.state !== 'running')) return
  const variant = pickVariant(SFX[key], lastVariant.get(key))
  const file = SFX[key] === 1 ? `sfx-${key}` : `sfx-${key}-${variant}`
  if (!host.cache.audio.exists(file) || !gate(key, performance.now(), GAP_MS[key] ?? DEFAULT_GAP_MS)) return
  lastVariant.set(key, variant)
  host.sound.play(file, { volume, rate: pitchJitter() })
  duckMs = Math.max(duckMs, DUCK_MS[key] ?? 0)
}

/** Sound for the React interface, which has no scene. */
export const uiSfx = (key: SfxKey) => { if (game) sfx(game, key) }

// Looping beds: music and ambience. Each fades towards `target`; `mix` runs once per game step, so live volumes, fades
// and ducking need no timers, and a bed asked for before its file has loaded starts when the file arrives.
type Bed = { layer: 'music' | 'ambience'; level: number; target: 0 | 1; sound?: Sound }
const beds = new Map<string, Bed>()
const FADE_MS = { music: 600, ambience: 1_000 }
const DUCK_LEVEL = 0.5
let duckMs = 0
let duck = 1

function fadeTo(layer: Bed['layer'], key: string | null, keepOthers = false) {
  if (!keepOthers) for (const b of beds.values()) if (b.layer === layer) b.target = 0
  if (!key) return
  const bed = beds.get(key)
  if (bed) bed.target = 1
  else beds.set(key, { layer, level: 0, target: 1 })
}

/** Loops `key`, fading out other music unless `layer` (the boss phase-3 layer plays on top). */
export function playMusic(_scene: Phaser.Scene, key: MusicKey, layer = false) { fadeTo('music', key, layer) }
export function stopMusic() { fadeTo('music', null) }
/** Cross-fades the room's background over about a second; null fades it out. */
export function ambience(_scene: Phaser.Scene, name: AmbienceKey | null) { fadeTo('ambience', name) }

// Loops that live somewhere in the world (torches, portal, campfire).
type Emitter = { key: EmitterKey; x: number; y: number; level: number; sound?: Sound }
const emitters = new Set<Emitter>()
const MAX_VOICES = 4
const EMITTER_FADE_MS = 250
const listener = { x: 160, y: 88 }
export function setListener(x: number, y: number) { listener.x = x; listener.y = y }

/** Loop at a place in the world. Ends with the scene, or earlier with `destroy()`. */
export function positional(scene: Phaser.Scene, key: EmitterKey, x: number, y: number): { destroy: () => void } {
  const e: Emitter = { key, x, y, level: 0 }
  emitters.add(e)
  const destroy = () => { emitters.delete(e); e.sound?.destroy(); e.sound = undefined; scene.events.off('shutdown', destroy) }
  scene.events.once('shutdown', destroy)
  return { destroy }
}

const setVolume = (s: Sound, v: number) => { if (s.volume !== v) s.setVolume?.(v) }

function mix(g: Phaser.Game, delta: number) {
  const s = getSettings()
  duckMs = Math.max(0, duckMs - delta)
  duck = approach(duck, duckMs > 0 ? DUCK_LEVEL : 1, delta / 300)
  // The music files are mastered 10 dB hotter than the rest: 0.5 leaves room to hear the place and the blows.
  const volume = { music: s.master * s.music * 0.5 * duck, ambience: s.master * s.sfx }

  for (const [key, b] of beds) {
    if (!b.sound && b.target && g.cache.audio.exists(key)) {
      b.sound = g.sound.add(key, { loop: true, volume: 0 }) as Sound
      // The phase-3 layer is the same track as the boss music: join it where it is, or the two play as a canon.
      b.sound.play({ loop: true, volume: 0, seek: key === 'music-boss-phase3' ? (beds.get('music-boss')?.sound?.seek ?? 0) : 0 })
    }
    if (b.sound || !b.target) b.level = approach(b.level, b.target, delta / FADE_MS[b.layer])
    if (b.level === 0 && b.target === 0) { b.sound?.destroy(); beds.delete(key) }
    else if (b.sound) setVolume(b.sound, fadeGain(b.level) * volume[b.layer])
  }

  const all = [...emitters]
  const near = all.map((e) => emitterVolume(Math.hypot(e.x - listener.x, e.y - listener.y)))
  const chosen = pickVoices(near, MAX_VOICES)
  let voices = all.filter((e) => e.sound).length
  all.forEach((e, i) => {
    const target = chosen.has(i) ? near[i] : 0
    if (!e.sound && target > 0 && voices < MAX_VOICES && g.cache.audio.exists(e.key)) {
      voices++
      e.sound = g.sound.add(e.key, { loop: true, volume: 0 }) as Sound
      e.sound.play({ loop: true, volume: 0, seek: Math.random() * e.sound.totalDuration }) // two torches must not crackle in step
    }
    if (!e.sound) return
    e.level = approach(e.level, target, delta / EMITTER_FADE_MS)
    if (e.level === 0 && target === 0) { e.sound.destroy(); e.sound = undefined; return }
    setVolume(e.sound, e.level * s.master * s.sfx)
    e.sound.setPan?.(Math.max(-0.6, Math.min(0.6, (e.x - listener.x) / 160)))
  })
}

let surface: Surface = 'stone'
export function setSurface(s: Surface) { surface = s }
const step = createStepper(22) // two steps per walk cycle at 90 px/s
/** Call every frame with the walker's position; plays a step per stride walked. */
export function footsteps(host: Host, x: number, y: number) { if (step(x, y)) sfx(host, `footstep-${surface}`) }
