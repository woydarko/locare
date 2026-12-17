import Phaser from 'phaser'
import type { Enemy } from '../entities/Enemy'
import { positional } from '../audio/sound'
import type { Player } from '../entities/Player'
import type { EnemyKind } from '../logic/enemy-ai'
import { Ambience } from './ambience'
import type { Decal } from '../rooms/decals'
import { createLighting, type Lighting, type LightHandle, type LightOptions } from './lighting'
import type { Rgb } from './lighting-grid'

export type MoodName = 'Cellar' | 'Forge' | 'Reliquary' | 'Boss'
type Mood = { ambient: number; torch: number; power: number; radius: number; shimmer: number }
/** Even, cool room light plus warm fire. One look per floor. Only things that are drawn burning or glowing give light: no lights without a source. */
export const MOODS: Record<MoodName, Mood> = {
  Cellar: { ambient: 0x94c0cc, torch: 0xffac48, power: 1.3, radius: 76, shimmer: 0 },
  Forge: { ambient: 0xd0a8b0, torch: 0xff9a40, power: 1, radius: 76, shimmer: 1 },
  Reliquary: { ambient: 0xa4b8e0, torch: 0xffbe5c, power: 1.1, radius: 76, shimmer: 0 },
  Boss: { ambient: 0x8c98cc, torch: 0xffa440, power: 1.3, radius: 76, shimmer: 0 },
}

const DEBRIS: Record<EnemyKind, readonly number[]> = {
  mossCrawler: [0x7bc96f, 0x274d32, 0xa8d46f], lanternWisp: [0x9ce8dc, 0x4fb3a9, 0xf2c14e], rustHound: [0xc77228, 0x8f4b22, 0xf2a541],
  shieldGolem: [0x9691ab, 0x6d6882, 0x4f4a61], emberBat: [0xff8b73, 0xe5534b, 0xf2c14e],
}
const ORB: Record<string, number> = { 'wisp-orb': 0xff6a50, 'warden-orb': 0xd890ff, 'reflected-orb': 0x7affea }
const DANGER = 0xff4a38

/** Mean colour of every 16x16 tile of a sheet, brightened to a bounce colour. */
export function tileColors(scene: Phaser.Scene, key: string): Rgb[] {
  const image = scene.textures.get(key).getSourceImage() as HTMLImageElement
  const c = document.createElement('canvas')
  c.width = image.width
  c.height = image.height
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.drawImage(image, 0, 0)
  const out: Rgb[] = []
  for (let y = 0; y + 16 <= c.height; y += 16) for (let x = 0; x + 16 <= c.width; x += 16) {
    const d = ctx.getImageData(x, y, 16, 16).data
    const sum = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]
    const top = Math.max(...sum, 1)
    out.push(sum.map((v) => 0.62 * (v / top) ** 1.5) as unknown as Rgb)
  }
  return out
}

const HOT = new Set([0xffffff, 0xff8b73, 0xe5534b, 0xf2c14e, 0x9ce8dc, 0x4fb3a9, 0x8fd3ff])
/** The blues and teals of the palette as reds of the same brightness. */
const RED: Record<number, number> = { 0x1e3d42: 0x4a161e, 0x284b7a: 0x4a161e, 0x2f6e6b: 0x8c2727, 0x4fb3a9: 0xe5534b, 0x5aa9e6: 0xe5534b, 0x9ce8dc: 0xff8b73, 0x8fd3ff: 0xff8b73 }
/** Copy of an atlas with the same frames and every pixel passed through `paint` (null leaves it out). */
function repaint(scene: Phaser.Scene, key: string, name: string, paint: (color: number) => number | null): string | null {
  if (scene.textures.exists(name)) return name
  const from = scene.textures.get(key)
  const image = from.getSourceImage() as HTMLImageElement
  const t = scene.textures.createCanvas(name, image.width, image.height)
  if (!t) return null
  t.context.drawImage(image, 0, 0)
  const data = t.context.getImageData(0, 0, image.width, image.height)
  const d = data.data
  for (let i = 0; i < d.length; i += 4) {
    const c = paint((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])
    if (c === null) d[i + 3] = 0
    else { d[i] = c >> 16; d[i + 1] = (c >> 8) & 255; d[i + 2] = c & 255 }
  }
  t.context.putImageData(data, 0, 0)
  t.refresh()
  for (const f of from.getFrameNames()) { const c = from.get(f); t.add(f, 0, c.cutX, c.cutY, c.cutWidth, c.cutHeight) }
  return name
}

/** Frames per second of the moving decals. */
const LIVE: Record<string, number> = { puddle: 2.5, 'ember-crack': 4, rune: 3 }
/** What surrounds the arena: dark rock that no light reaches. [x, y, width, height] */
const ROCK = [[-320, -176, 960, 176], [-320, 176, 960, 176], [-320, 0, 320, 176], [320, 0, 320, 176]] as const

type Watched = {
  player: Player
  enemies: () => readonly Enemy[]
  projectiles: () => readonly { sprite: Phaser.GameObjects.Sprite }[]
  fire: () => readonly { sprite: Phaser.GameObjects.Sprite }[]
}
type Torch = { fire: { destroy: () => void }; sprite: Phaser.GameObjects.Sprite | null; light: LightHandle; halo: LightHandle; x: number; y: number; gust: number }

/** Light, air and small reactions of a run. Only watches the game; nothing here decides anything. */
export class DungeonFx {
  readonly lights: Lighting
  readonly air: Ambience
  private torches: Torch[] = []
  private roomLights: LightHandle[] = []
  private things: Phaser.GameObjects.GameObject[] = []
  private runes: Phaser.GameObjects.Sprite[] = []
  private lastStep = 0
  private rollEnd = 0

  constructor(private scene: Phaser.Scene, private watch: Watched) {
    this.lights = createLighting(scene, { ambient: MOODS.Cellar.ambient, bounce: 0.6, vignette: 0 })
    this.air = new Ambience(scene, this.lights)
    if (scene.textures.exists('cellar')) {
      const rock = ROCK.map(([x, y, w, h]) => scene.add.tileSprite(x, y, w, h, 'cellar', 1).setOrigin(0).setDepth(-3).setTint(0x74708a)) // above the light
      scene.events.on('room:tiles', (key: string) => { if (scene.textures.exists(key)) for (const r of rock) r.setTexture(key, 1) })
      scene.events.once('shutdown', () => scene.events.off('room:tiles'))
    }
    this.join(watch.player, 'm', 0.82)
    this.lights.everyFrame((add) => this.combatLights(add))
    const step = () => this.react()
    scene.events.on('postupdate', step)
    scene.events.once('shutdown', () => scene.events.off('postupdate', step))
  }

  /** A character gets a shadow and takes the room's light. */
  join(who: Phaser.GameObjects.Sprite, size: 's' | 'm' | 'l', min: number, dy = 7) {
    this.lights.lit(who as never, min)
    this.air.shadow(who, size, dy)
  }

  enemy(e: Enemy) {
    const floats = e.kind === 'lanternWisp' || e.kind === 'emberBat'
    this.join(e, floats ? 's' : 'm', e.kind === 'lanternWisp' ? 1 : 0.8, floats ? 11 : 7)
    this.embers(e)
  }

  /** Eyes, embers and hot blades keep shining in the dark: a copy of the sprite with only its glowing colours, drawn unlit on top. */
  embers(who: Phaser.GameObjects.Sprite) {
    const { scene } = this
    const key = repaint(scene, who.texture.key, `${who.texture.key}-embers`, (c) => (HOT.has(c) ? c : null))
    if (!key) return
    const glow = scene.add.sprite(who.x, who.y, key, who.frame.name)
    const follow = () => glow.setFrame(who.frame.name).setPosition(who.x, who.y).setFlipX(who.flipX).setScale(who.scaleX, who.scaleY).setAlpha(who.alpha).setDepth(who.depth + 0.01).setVisible(who.visible && who.tintMode === Phaser.TintModes.MULTIPLY)
    scene.events.on('prerender', follow)
    who.once('destroy', () => { scene.events.off('prerender', follow); glow.destroy() })
  }

  clearRoom() {
    for (const l of this.roomLights) l.destroy()
    for (const t of this.torches) { t.fire.destroy(); t.light.destroy(); t.halo.destroy(); t.sprite?.destroy() }
    for (const o of this.things) o.destroy()
    this.roomLights = []
    this.torches = []
    this.things = []
    this.runes = []
    this.air.clear()
  }

  mood(name: MoodName) {
    const m = MOODS[name]
    this.lights.setAmbient(m.ambient)
    this.lights.configure({ shimmer: m.shimmer })
  }

  /** A burning torch or brazier: animated flame, light, sparks and thin smoke. */
  torch(x: number, y: number, kind: 'wall-torch' | 'brazier', mood: MoodName) {
    const m = MOODS[mood]
    const { scene, air } = this
    const anim = `props:${kind}`
    const sprite = scene.anims.exists(anim) ? scene.add.sprite(x, y, 'props').play({ key: anim, startFrame: Math.floor(Math.random() * 3), frameRate: 7 + Math.random() * 3 }).setDepth(-4.5) : null
    const light = this.lights.addLight({ x, y: kind === 'brazier' ? y - 6 : y + 10, radius: m.radius, color: m.torch, intensity: m.power * (kind === 'brazier' ? 0.85 : 1), flicker: 1, glow: 0.1 })
    // The flame itself: lights the wall it hangs on and blooms.
    const halo = this.lights.addLight({ x, y: y - 3, radius: 26, color: m.torch, intensity: 0.7, flicker: 1, glow: 0.6, shadows: false })
    this.torches.push({ fire: positional(scene, 'fire-crackle', x, y), sprite, light, halo, x: light.x, y, gust: 0 })
    air.every(420, () => air.sparks(x, y - 4, 1))
    air.every(520, () => air.smoke(x, y - 7))
  }

  light(o: LightOptions) { const l = this.lights.addLight(o); this.roomLights.push(l); return l }

  /** Everything that makes the air of a floor its own. `spot` gives a random floor point, `marks` are cracked floor tiles. */
  weather(name: MoodName, spot: () => { x: number; y: number }, marks: readonly { x: number; y: number }[]) {
    const { air } = this
    const mote = (colors: readonly number[], alpha: number) => () => {
      const p = spot()
      air.dot(p.x, p.y, { vx: -3 + Math.random() * 6, vy: -4 + Math.random() * 5, sway: 8, ttl: 3500 + Math.random() * 2500, colors, alpha, lit: true })
    }
    if (name === 'Cellar') {
      air.every(260, mote([0xa79f8f], 0.7))
      air.every(900, () => this.drip(spot()))
    } else if (name === 'Forge') {
      const ember = (p: { x: number; y: number }) => air.dot(p.x, p.y, { vx: -3 + Math.random() * 6, vy: -14 - Math.random() * 16, sway: 9, ttl: 1600 + Math.random() * 1600, colors: [0xf2c14e, 0xf2a541, 0xff8b73, 0xe5534b, 0x8c2727], size: Math.random() < 0.15 ? 2 : 1 })
      air.every(95, () => ember(spot()))
      if (marks.length) air.every(240, () => ember(marks[Math.floor(Math.random() * marks.length)]))
    } else if (name === 'Reliquary') {
      air.every(85, mote([0xf2e9d8, 0xf2c14e, 0xf2e9d8], 0.95))
    } else {
      air.every(150, mote([0xa79f8f, 0xf2a541], 0.8))
    }
  }

  /** Flat decorations on the floor: below the light, the shadows and everything that moves. */
  decals(list: readonly Decal[]) {
    const { scene, air } = this
    if (!scene.textures.exists('decals')) return
    for (const d of list) {
      const count = scene.textures.get('decals').getFrameNames().filter((f) => f.replace(/-\d+$/, '') === d.kind).length
      const first = Math.floor(d.pick * count)
      const sprite = scene.add.sprite(d.x, d.y, 'decals', `${d.kind}-${first}`).setDepth(-9).setAlpha(d.kind === 'rune' ? 0.7 : 1) // quieter than a reflected orb
      this.things.push(sprite)
      const live = LIVE[d.kind]
      if (!live) continue
      if (!air.calm) sprite.play({ key: `decals:${d.kind}`, startFrame: first, frameRate: live })
      if (d.kind === 'rune') this.runes.push(sprite)
    }
  }

  /** Phase 3: the hall turns red, and the fires and runes with it. */
  rage() {
    this.lights.setAmbient(0xd07078, 900)
    for (const t of this.torches) t.light.color = t.halo.color = 0xff4426
    const red = this.runes.length ? repaint(this.scene, 'decals', 'decals-red', (c) => RED[c] ?? c) : null
    if (red && !this.scene.anims.exists('decals:rune-red')) this.scene.anims.create({ key: 'decals:rune-red', frames: [0, 1, 2, 3].map((n) => ({ key: red, frame: `rune-${n}` })), repeat: -1 })
    for (const r of this.runes) {
      r.setAlpha(1)
      if (red) r.stop().setTexture(red, r.frame.name)
      if (red && !this.air.calm) r.play({ key: 'decals:rune-red', frameRate: 5 })
    }
    const { air } = this
    air.every(60, () => air.dot(20 + Math.random() * 280, 30 + Math.random() * 140, { vy: -20 - Math.random() * 20, sway: 10, ttl: 1600, colors: [0xf2c14e, 0xff8b73, 0xe5534b, 0x8c2727] }))
  }

  /** The door's two halves slide into the wall while light from the next room falls in. The tile below is already open. */
  openDoor(tiles: string, frame: number, x: number, y: number) {
    const { scene } = this
    const halves = [0, 8].map((top) => scene.add.image(x, y, tiles, frame).setOrigin(0).setCrop(0, top, 16, 8).setDepth(-4.6))
    this.things.push(...halves)
    const light = this.light({ x: x - 4, y: y + 8, radius: 56, color: 0xffe0b0, intensity: 0, glow: 0.2 })
    const state = { gap: 0 }
    scene.tweens.add({ targets: state, gap: 8, duration: 420, onUpdate: () => {
      const g = Math.floor(state.gap)
      halves[0].setCrop(0, g, 16, 8 - g).setY(y - g)
      halves[1].setCrop(0, 8, 16, 8 - g).setY(y + g)
      light.intensity = state.gap * 0.12
    }, onComplete: () => { for (const h of halves) h.setVisible(false) } })
    for (let i = 0; i < 10; i++) this.air.dot(x + 2 + Math.random() * 8, y + Math.random() * 16, { vx: -10 - Math.random() * 18, vy: -8 + Math.random() * 10, ttl: 500 + Math.random() * 400, colors: [0xa79f8f, 0x6e6559], alpha: 0.8 })
  }

  died(e: Enemy) { this.air.debris(e.x, e.y, DEBRIS[e.kind]) }

  slam(x: number, y: number) { this.air.landing(x, y + 8) }

  bolt(x: number, y: number) { this.lights.flash(x, y, 0x8fd3ff, 48, 200, 1.4) }

  /** Flames near a rolling player lean with the draught. */
  roll(p: Player) {
    this.rollEnd = this.scene.time.now + 300
    const push = Math.sign(p.body.velocity.x || p.facing.x)
    for (const t of this.torches) if (Math.hypot(t.x - p.x, t.y - p.y) < 60) {
      t.gust = push * 6
      this.air.sparks(t.x, t.y - 4, 5, push * 34)
    }
  }

  private react() {
    const p = this.watch.player
    if (!p.active || this.scene.anims.paused) return
    const now = this.scene.time.now
    if (this.rollEnd && now >= this.rollEnd) { this.rollEnd = 0; this.air.landing(p.x, p.y + 7) }
    if (!this.rollEnd && p.body.velocity.lengthSq() > 900 && now - this.lastStep > 190) { this.lastStep = now; this.air.step(p.x, p.y + 7) }
    for (const t of this.torches) {
      if (Math.abs(t.gust) < 0.2) continue
      t.gust *= 0.93
      t.light.x = t.halo.x = t.x + t.gust
      t.sprite?.setFlipX(t.gust < -1.5)
    }
  }

  /** Only what burns or glows by itself: the lantern of a wisp, magic orbs, a trail of fire. Warnings are red marks on the floor, not light. */
  private combatLights(add: (o: LightOptions) => void) {
    const { enemies, projectiles, fire } = this.watch
    for (const e of enemies()) if (e.active && e.kind === 'lanternWisp') add({ x: e.x, y: e.y, radius: 32, color: 0xffb860, intensity: 0.6 * e.alpha, glow: 0.2, shadows: false })
    for (const p of projectiles()) if (p.sprite.active) {
      const anim = (p.sprite.anims.currentAnim?.key ?? '').split(':')[1]
      add({ x: p.sprite.x, y: p.sprite.y, radius: 22, color: ORB[anim] ?? DANGER, intensity: 0.9, glow: 0.5, shadows: false })
    }
    for (const t of fire()) add({ x: t.sprite.x, y: t.sprite.y, radius: 28, color: 0xff8a30, intensity: 0.9, glow: 0.4, shadows: false })
  }

  /** A drop falls from the ceiling and breaks on the floor. */
  private drip(p: { x: number; y: number }) {
    const { air, scene } = this
    air.dot(p.x, p.y - 44, { vy: 130, ttl: 340, colors: [0x9ce8dc], alpha: 0.8 })
    scene.time.delayedCall(330, () => {
      for (const s of [-1, 1]) air.dot(p.x, p.y, { vx: s * 14, vy: -22, gravity: 160, floor: p.y + 1, ttl: 300, colors: [0x9ce8dc, 0x4fb3a9], depth: -1 })
    })
  }
}
