import type Phaser from 'phaser'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings, saveSettings } from '../../settings'

// A stand-in for Phaser's sound manager: records what sounds and how loud.
type Fake = { key: string; volume: number; playing: boolean; setVolume: (v: number) => void }
async function setup(files: (key: string) => boolean = () => true) {
  vi.resetModules()
  const { saveSettings: save } = await import('../../settings')
  const audio = await import('./sound')
  const oneShots: { key: string; volume: number }[] = []
  const loops: Fake[] = []
  const context = { state: 'running' }
  let tick = (_t: number, _d: number) => {}
  const game = {
    cache: { audio: { exists: files } },
    loop: { running: true },
    sound: {
      update: vi.fn(),
      context,
      play: (key: string, c: { volume: number }) => oneShots.push({ key, volume: c.volume }),
      add: (key: string) => {
        const s = { key, volume: 0, playing: false, totalDuration: 8, seek: 3, play() { this.playing = true }, setVolume(v: number) { this.volume = v }, setPan() {}, destroy() { this.playing = false; loops.splice(loops.indexOf(this), 1) } }
        loops.push(s)
        return s
      },
    },
    events: { on: (_e: string, fn: typeof tick) => { tick = fn }, once: () => {} },
  }
  const shutdown: (() => void)[] = []
  const scene = { ...game, game, load: { audio: () => {}, once: () => {} }, events: { once: (_e: string, fn: () => void) => shutdown.push(fn), off: () => {} } } as unknown as Phaser.Scene
  audio.preloadAudio(scene)
  const run = (ms: number) => { for (let t = 0; t < ms; t += 16) tick(t, 16) }
  return { audio, game, scene, oneShots, loops, context, run, save, shutdown }
}
const store = { getItem: () => null, setItem: () => {} }
const volume = (loops: Fake[], key: string) => loops.find((l) => l.key === key)?.volume ?? 0

beforeEach(() => { vi.stubGlobal('localStorage', store); saveSettings(defaultSettings(false), store) })

describe('sound', () => {
  it('has a file for every key, and every key in exactly one load list', async () => {
    const { audio } = await setup()
    const all = [...audio.FIRST_SCREEN, ...audio.LATER.flat()]
    expect(new Set(all).size).toBe(all.length)
    const files = Object.keys(import.meta.glob('../../../public/assets/audio/*.ogg')).map((p) => p.replace(/^.*\/|\.ogg$/g, ''))
    // A clone of the public repository has only the CC0 music: the ElevenLabs files may not be shared on their own.
    const expected = files.includes('amb-cellar') ? all : all.filter((f) => f.startsWith('music-') && f !== 'music-village')
    expect(files.sort()).toEqual(expected.sort())
  })
  it('stays silent, without a crash, when files are missing', async () => {
    const { audio, scene, oneShots, loops, run } = await setup(() => false)
    audio.sfx(scene, 'hit')
    audio.playMusic(scene, 'music-dungeon')
    audio.ambience(scene, 'amb-cellar')
    audio.positional(scene, 'fire-crackle', 160, 88)
    run(2_000)
    expect([oneShots.length, loops.length]).toEqual([0, 0])
  })
  it('plays one sound when several hits land in one frame', async () => {
    const { audio, scene, oneShots } = await setup()
    for (let i = 0; i < 5; i++) audio.sfx(scene, 'hit')
    audio.sfx(scene, 'kill')
    expect(oneShots.map((s) => s.key.replace(/-\d$/, ''))).toEqual(['sfx-hit', 'sfx-kill'])
  })
  it('drops one-shots while the audio context is suspended, so they cannot burst out later', async () => {
    const { audio, scene, oneShots, context } = await setup()
    context.state = 'suspended'
    audio.sfx(scene, 'hit')
    audio.uiSfx('ui-confirm')
    expect(oneShots).toEqual([])
  })
  it('starts music that was asked for before its file had loaded', async () => {
    let loaded = false
    const { audio, scene, loops, run } = await setup(() => loaded)
    audio.playMusic(scene, 'music-dungeon')
    run(500)
    loaded = true
    run(2_600)
    expect(volume(loops, 'music-dungeon')).toBeCloseTo(0.6 * 0.5)
  })
  it('cross-fades ambience in about a second and leaves music alone', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.playMusic(scene, 'music-dungeon')
    audio.ambience(scene, 'amb-cellar')
    run(1_100)
    audio.ambience(scene, 'amb-forge')
    run(500)
    expect(volume(loops, 'amb-cellar')).toBeGreaterThan(0)
    expect(volume(loops, 'amb-forge')).toBeGreaterThan(0)
    run(700)
    expect(loops.map((l) => l.key).sort()).toEqual(['amb-forge', 'music-dungeon'])
    audio.ambience(scene, null)
    run(1_100)
    expect(loops.map((l) => l.key)).toEqual(['music-dungeon'])
  })
  it('follows the volume settings live, and 0 is silent', async () => {
    const { audio, scene, loops, oneShots, run, save } = await setup()
    audio.playMusic(scene, 'music-dungeon')
    audio.ambience(scene, 'amb-cellar')
    audio.positional(scene, 'fire-crackle', 160, 88)
    run(1_100)
    expect(loops.every((l) => l.volume > 0)).toBe(true)
    save({ ...defaultSettings(false), master: 0 }, store)
    run(16)
    audio.sfx(scene, 'hit')
    expect(loops.map((l) => l.volume)).toEqual([0, 0, 0])
    expect(oneShots).toEqual([])
  })
  it('keeps fading and following the sliders while the game sleeps behind a menu', async () => {
    vi.useFakeTimers()
    try {
      const { audio, game, scene, loops, save } = await setup()
      game.loop.running = false
      audio.ambience(scene, 'amb-village-night')
      vi.advanceTimersByTime(1_500)
      expect(volume(loops, 'amb-village-night')).toBeCloseTo(0.8)
      save({ ...defaultSettings(false), sfx: 0.2 }, store)
      vi.advanceTimersByTime(100)
      expect(volume(loops, 'amb-village-night')).toBeCloseTo(0.2)
      expect(game.sound.update).toHaveBeenCalled() // Phaser schedules the next round of a loop there
    } finally { vi.useRealTimers() }
  })
  it('crosses from village to dungeon slowly and keeps the boss entrance fast', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.playMusic(scene, 'music-village')
    run(2_600)
    expect(volume(loops, 'music-village')).toBeCloseTo(0.3)
    audio.playMusic(scene, 'music-dungeon')
    run(1_300)
    expect(loops.map((l) => l.key).sort()).toEqual(['music-dungeon', 'music-village'])
    run(1_400)
    expect(loops.map((l) => l.key)).toEqual(['music-dungeon'])
    audio.playMusic(scene, 'music-boss')
    run(650)
    expect(loops.map((l) => l.key)).toEqual(['music-boss'])
  })
  it('plays the village music 4 dB softer behind a menu without starting it again, and leaves the dungeon alone', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.playMusic(scene, 'music-village')
    run(2_600)
    const before = loops[0]
    audio.setMenuOpen(true)
    run(600)
    expect(20 * Math.log10(volume(loops, 'music-village') / 0.3)).toBeCloseTo(-4, 1)
    audio.setMenuOpen(false)
    run(600)
    expect(volume(loops, 'music-village')).toBeCloseTo(0.3)
    expect(loops[0]).toBe(before)
    audio.setMenuOpen(true)
    audio.playMusic(scene, 'music-dungeon')
    run(2_700)
    expect(volume(loops, 'music-dungeon')).toBeCloseTo(0.3)
  })
  it('lets the sting of a run end before the village music starts', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.sfx(scene, 'defeat')
    audio.playMusic(scene, 'music-village')
    run(2_700)
    expect(loops).toEqual([])
    run(300)
    expect(loops.map((l) => l.key)).toEqual(['music-village'])
  })
  it('dips the music a little under a voice', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.playMusic(scene, 'music-village')
    run(2_600)
    audio.sfx(scene, 'voice-tinker')
    run(500)
    expect(volume(loops, 'music-village')).toBeCloseTo(0.3 * 0.7)
    run(1_000)
    expect(volume(loops, 'music-village')).toBeCloseTo(0.3)
  })
  it('waits for the first click, so music and ambience still fade in', async () => {
    const { audio, scene, loops, context, run } = await setup()
    context.state = 'suspended'
    audio.ambience(scene, 'amb-village-night')
    audio.playMusic(scene, 'music-village')
    run(5_000)
    expect(loops).toEqual([])
    context.state = 'running'
    run(100)
    expect(volume(loops, 'music-village')).toBeGreaterThan(0)
    expect(volume(loops, 'music-village')).toBeLessThan(0.05)
  })
  it('ducks the music under the roar and brings it back', async () => {
    const { audio, scene, loops, run } = await setup()
    audio.playMusic(scene, 'music-boss')
    run(1_000)
    const full = volume(loops, 'music-boss')
    audio.sfx(scene, 'warden-roar')
    run(500)
    expect(volume(loops, 'music-boss')).toBeCloseTo(full / 2)
    run(2_500)
    expect(volume(loops, 'music-boss')).toBeCloseTo(full)
  })
  it('gives at most 4 voices to the nearest torches and ends them with the scene', async () => {
    const { audio, scene, loops, run, shutdown } = await setup()
    for (let x = 0; x < 320; x += 40) audio.positional(scene, 'fire-crackle', x, 10)
    for (const x of [10, 160, 300]) {
      audio.setListener(x, 20)
      for (let i = 0; i < 40; i++) { run(16); expect(loops.length).toBeLessThanOrEqual(4) }
    }
    expect(loops.length).toBeGreaterThan(0)
    for (const fn of shutdown) fn()
    run(16)
    expect(loops.length).toBe(0)
  })
  it('walks on the surface that was set', async () => {
    const { audio, scene, oneShots } = await setup()
    audio.setSurface('grass')
    for (let x = 0; x <= 30; x += 2) audio.footsteps(scene, x, 0)
    expect(oneShots.map((s) => s.key)).toEqual([expect.stringMatching(/^sfx-footstep-grass-[123]$/)])
  })
})
