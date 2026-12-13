import Phaser from 'phaser'
import { getSettings, onSettings } from '../../settings'
import { pitchJitter } from '../fx/juice'

const SFX = ['coin', 'dodge', 'door-lock', 'door-open', 'hit', 'hurt', 'kill', 'lightning', 'pickup', 'reflect', 'swing', 'telegraph'] as const
export type SfxKey = (typeof SFX)[number]
const MUSIC = ['music-dungeon', 'music-boss', 'music-boss-phase3'] as const

export function preloadAudio(scene: Phaser.Scene) {
  for (const k of SFX) scene.load.audio(`sfx-${k}`, `/assets/audio/sfx-${k}.ogg`)
  for (const k of MUSIC) scene.load.audio(k, `/assets/audio/${k}.ogg`)
}

/** One-shot sound with +-5% pitch; silent at volume 0. */
export function sfx(scene: Phaser.Scene, key: SfxKey, gain = 1) {
  const s = getSettings()
  const volume = s.master * s.sfx * gain
  // A missing or undecodable file (e.g. OGG on old Safari) means silence, never a crash.
  if (volume > 0 && scene.cache.audio.exists(`sfx-${key}`)) scene.sound.play(`sfx-${key}`, { volume, rate: pitchJitter() })
}

const playing = new Map<string, Phaser.Sound.BaseSound & { setVolume?: (v: number) => unknown }>()
const musicVolume = () => getSettings().master * getSettings().music * 0.7
onSettings(() => { for (const m of playing.values()) m.setVolume?.(musicVolume()) })

/** Loops `key`, stopping other loops unless `layer` (the boss phase-3 layer plays on top). */
export function playMusic(scene: Phaser.Scene, key: (typeof MUSIC)[number], layer = false) {
  if (playing.has(key) || !scene.cache.audio.exists(key)) return
  if (!layer) stopMusic()
  const m = scene.sound.add(key, { loop: true, volume: musicVolume() }) as Phaser.Sound.BaseSound & { setVolume?: (v: number) => unknown }
  m.play()
  playing.set(key, m)
}

export function stopMusic() {
  for (const m of playing.values()) { m.stop(); m.destroy() }
  playing.clear()
}
