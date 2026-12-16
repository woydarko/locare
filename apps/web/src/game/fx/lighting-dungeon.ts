import Phaser from 'phaser'
import type { Enemy } from '../entities/Enemy'
import { getSettings } from '../../settings'
import { positional } from '../audio/sound'
import type { Player } from '../entities/Player'
import type { VaultWarden } from '../entities/VaultWarden'
import type { EnemyKind } from '../logic/enemy-ai'
import { Ambience, ditherTexture } from './ambience'
import type { Decal } from '../rooms/decals'
import { createLighting, type Lighting, type LightHandle, type LightOptions } from './lighting'
import type { Rgb } from './lighting-grid'

export type MoodName = 'Cellar' | 'Forge' | 'Reliquary' | 'Boss'
type Mood = { ambient: number; outside: number; torch: number; power: number; radius: number; bounce: number; shimmer: number; vignette: number }
/** Cool ambient, warm fire. One look per floor. */
export const MOODS: Record<MoodName, Mood> = {
  Cellar: { ambient: 0x265866, outside: 0x24444c, torch: 0xffac48, power: 2.5, radius: 98, bounce: 1, shimmer: 0, vignette: 0.55 },
  Forge: { ambient: 0x50405c, outside: 0x4a2a20, torch: 0xff9a40, power: 1.7, radius: 94, bounce: 0.9, shimmer: 1, vignette: 0.55 },
  Reliquary: { ambient: 0x374a6c, outside: 0x22344e, torch: 0xffbe5c, power: 2.1, radius: 100, bounce: 0.9, shimmer: 0, vignette: 0.5 },
  Boss: { ambient: 0x222c54, outside: 0x1c2240, torch: 0xffa440, power: 2.5, radius: 88, bounce: 0.9, shimmer: 0, vignette: 0.8 },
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

/** How the moving decals run and shine. */
const LIVE: Record<string, { fps: number; light?: Pick<LightOptions, 'color' | 'radius' | 'intensity' | 'flicker' | 'glow'> }> = {
  puddle: { fps: 2.5 },
  'ember-crack': { fps: 4, light: { color: 0xff5a20, radius: 22, intensity: 1, flicker: 0.8, glow: 0.12 } },
  rune: { fps: 3, light: { color: 0x4fb3d9, radius: 26, intensity: 0.7, flicker: 0.3, glow: 0.08 } },
}

type Watched = {
  player: Player
  enemies: () => readonly Enemy[]
  projectiles: () => readonly { sprite: Phaser.GameObjects.Sprite }[]
  fire: () => readonly { sprite: Phaser.GameObjects.Sprite }[]
  pickups: () => readonly { sprite: Phaser.GameObjects.Sprite }[]
  boss: () => VaultWarden | undefined
}
type Torch = { fire: { destroy: () => void }; sprite: Phaser.GameObjects.Sprite | null; light: LightHandle; halo: LightHandle; x: number; y: number; gust: number }

/** Light, air and small reactions of a run. Only watches the game; nothing here decides anything. */
export class DungeonFx {
  readonly lights: Lighting
  readonly air: Ambience
  private torches: Torch[] = []
  private roomLights: LightHandle[] = []
  private things: Phaser.GameObjects.GameObject[] = []
  private runes: { sprite: Phaser.GameObjects.Sprite; light: LightHandle }[] = []
  private lastStep = 0
  private rollEnd = 0

  constructor(private scene: Phaser.Scene, private watch: Watched) {
    this.lights = createLighting(scene, { ambient: MOODS.Cellar.ambient })
    this.air = new Ambience(scene, this.lights)
    // Dark rock around the arena, so torch light that leaks out has something to fall on.
    if (scene.textures.exists('cellar')) {
      const rock = scene.add.tileSprite(-320, -176, 960, 528, 'cellar', 1).setOrigin(0).setDepth(-20).setTint(0x9a9ab0)
      scene.events.on('room:tiles', (key: string) => scene.textures.exists(key) && rock.setTexture(key, 1))
      scene.events.once('shutdown', () => scene.events.off('room:tiles'))
    }
    this.join(watch.player, 'm', 0.82)
    this.lights.everyFrame((add, now) => this.combatLights(add, now))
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
    this.lights.configure({ outside: m.outside, bounce: m.bounce, shimmer: m.shimmer, vignette: m.vignette })
  }

  /** A burning torch or brazier: animated flame, light, sparks and thin smoke. */
  torch(x: number, y: number, kind: 'wall-torch' | 'brazier', mood: MoodName) {
    const m = MOODS[mood]
    const { scene, air } = this
    const anim = `props:${kind}`
    const sprite = scene.anims.exists(anim) ? scene.add.sprite(x, y, 'props').play({ key: anim, startFrame: Math.floor(Math.random() * 3), frameRate: 7 + Math.random() * 3 }).setDepth(-4.5) : null
    const light = this.lights.addLight({ x, y: kind === 'brazier' ? y - 6 : y + 10, radius: m.radius, color: m.torch, intensity: m.power * (kind === 'brazier' ? 0.85 : 1), flicker: 1, glow: 0.1 })
    // The flame itself: lights the wall it hangs on and blooms.
    const halo = this.lights.addLight({ x, y: y - 3, radius: 34, color: m.torch, intensity: 0.9, flicker: 1, glow: 0.75, shadows: false })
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
      air.fogBank(16, 40, 288, 120, 5, 0x4fb3a9, 0.16)
      air.every(900, () => this.drip(spot()))
    } else if (name === 'Forge') {
      const ember = (p: { x: number; y: number }) => air.dot(p.x, p.y, { vx: -3 + Math.random() * 6, vy: -14 - Math.random() * 16, sway: 9, ttl: 1600 + Math.random() * 1600, colors: [0xf2c14e, 0xf2a541, 0xff8b73, 0xe5534b, 0x8c2727], size: Math.random() < 0.15 ? 2 : 1 })
      air.every(95, () => ember(spot()))
      for (const m of marks.slice(0, 10)) this.light({ x: m.x, y: m.y, radius: 22, color: 0xff5a20, intensity: 1.5, flicker: 0.8, glow: 0.18, shadows: false })
      if (marks.length) air.every(240, () => ember(marks[Math.floor(Math.random() * marks.length)]))
    } else if (name === 'Reliquary') {
      air.every(85, mote([0xf2e9d8, 0xf2c14e, 0xf2e9d8], 0.95))
      for (const x of [74, 168, 262]) this.shaft(x)
    } else {
      air.every(150, mote([0xa79f8f, 0xf2a541], 0.8))
      air.fogBank(16, 60, 288, 100, 5, 0x6d6882, 0.16)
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
      if (!air.calm) sprite.play({ key: `decals:${d.kind}`, startFrame: first, frameRate: live.fps })
      if (!live.light) continue
      const light = this.light({ x: d.x, y: d.y, shadows: false, ...live.light })
      if (d.kind === 'rune') this.runes.push({ sprite, light })
    }
  }

  /** Phase 3: the hall turns red, and the fires and runes with it. */
  rage() {
    this.lights.setAmbient(0x4c1c30, 900)
    for (const t of this.torches) t.light.color = t.halo.color = 0xff4426
    const red = this.runes.length ? repaint(this.scene, 'decals', 'decals-red', (c) => RED[c] ?? c) : null
    if (red && !this.scene.anims.exists('decals:rune-red')) this.scene.anims.create({ key: 'decals:rune-red', frames: [0, 1, 2, 3].map((n) => ({ key: red, frame: `rune-${n}` })), repeat: -1 })
    for (const r of this.runes) {
      r.light.color = 0xff4426
      r.light.intensity = 1.1
      r.sprite.setAlpha(1)
      if (red) r.sprite.stop().setTexture(red, r.sprite.frame.name)
      if (red && !this.air.calm) r.sprite.play({ key: 'decals:rune-red', frameRate: 5 })
    }
    this.lights.flash(160, 88, 0xff4426, 190, 700, 2)
    const { air } = this
    air.every(60, () => air.dot(20 + Math.random() * 280, 30 + Math.random() * 140, { vy: -20 - Math.random() * 20, sway: 10, ttl: 1600, colors: [0xf2c14e, 0xff8b73, 0xe5534b, 0x8c2727] }))
  }

  /** The door's two halves slide into the wall while light from the next room falls in. The tile below is already open. */
  openDoor(tiles: string, frame: number, x: number, y: number) {
    const { scene } = this
    const halves = [0, 8].map((top) => scene.add.image(x, y, tiles, frame).setOrigin(0).setCrop(0, top, 16, 8).setDepth(-4.6))
    this.things.push(...halves)
    const light = this.light({ x: x - 4, y: y + 8, radius: 84, color: 0xffe0b0, intensity: 0, glow: 0.35 })
    const state = { gap: 0 }
    scene.tweens.add({ targets: state, gap: 8, duration: 420, onUpdate: () => {
      const g = Math.floor(state.gap)
      halves[0].setCrop(0, g, 16, 8 - g).setY(y - g)
      halves[1].setCrop(0, 8, 16, 8 - g).setY(y + g)
      light.intensity = state.gap * 0.19
    }, onComplete: () => { for (const h of halves) h.setVisible(false) } })
    for (let i = 0; i < 10; i++) this.air.dot(x + 2 + Math.random() * 8, y + Math.random() * 16, { vx: -10 - Math.random() * 18, vy: -8 + Math.random() * 10, ttl: 500 + Math.random() * 400, colors: [0xa79f8f, 0x6e6559], alpha: 0.8 })
  }

  died(e: Enemy) {
    this.air.debris(e.x, e.y, DEBRIS[e.kind])
    this.lights.flash(e.x, e.y, 0x9ce8dc, 44, 260, 1)
  }

  hit(x: number, y: number) { this.lights.flash(x, y, 0xfff0d0, 34, 120, 1.1) }

  slam(x: number, y: number) {
    this.lights.flash(x, y, 0xff9a60, 80, 320, 1.8)
    this.air.landing(x, y + 8)
  }

  bolt(x: number, y: number) { this.lights.flash(x, y, 0x8fd3ff, 72, 240, 2.2) }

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

  private combatLights(add: (o: LightOptions) => void, now: number) {
    const { player, enemies, projectiles, fire, pickups, boss } = this.watch
    if (player.active) add({ x: player.x, y: player.y, radius: 70, color: 0xffcf96, intensity: 0.55, glow: 0 })
    const pulse = getSettings().flashes && !this.air.calm ? 0.75 + 0.25 * Math.sin(now / 60) : 1
    for (const e of enemies()) {
      if (!e.active) continue
      const warns = e.ai.mode === 'telegraph'
      // Pale ground under every enemy: its dark outline stands out in the darkest corner.
      add({ x: e.x, y: e.y + 2, radius: 30, color: 0xa8bce0, intensity: 0.6 * e.alpha, glow: 0, shadows: false })
      if (e.kind === 'lanternWisp') add({ x: e.x, y: e.y, radius: warns ? 56 : 36, color: 0xffb860, intensity: (warns ? 1.6 * pulse : 0.8) * e.alpha, glow: warns ? 0.6 : 0.3, shadows: false })
      else if (e.kind === 'emberBat') add({ x: e.x, y: e.y, radius: warns ? 46 : 30, color: 0xff7a38, intensity: (warns ? 1.6 * pulse : 0.9) * e.alpha, glow: warns ? 0.6 : 0.3, shadows: false })
      if (!warns) continue
      // The warning itself shines: the ground that will be hit is the reddest, brightest ground in the room.
      if (e.kind === 'rustHound') for (const d of [12, 34, 56]) add({ x: e.x + e.ai.attackDir.x * d, y: e.y + e.ai.attackDir.y * d, radius: 26, color: DANGER, intensity: 1.5 * pulse, glow: 0.2, shadows: false })
      else if (e.kind === 'shieldGolem') add({ x: e.x, y: e.y, radius: 42, color: DANGER, intensity: 2 * pulse, glow: 0.3, shadows: false })
      else if (e.kind === 'mossCrawler') add({ x: e.x, y: e.y, radius: 30, color: DANGER, intensity: 1.5 * pulse, glow: 0.25, shadows: false })
    }
    for (const p of projectiles()) if (p.sprite.active) {
      const anim = (p.sprite.anims.currentAnim?.key ?? '').split(':')[1]
      add({ x: p.sprite.x, y: p.sprite.y, radius: 34, color: ORB[anim] ?? DANGER, intensity: 1.5, glow: 0.7, shadows: false })
    }
    for (const t of fire()) add({ x: t.sprite.x, y: t.sprite.y, radius: 38, color: 0xff8a30, intensity: 1.3 + 0.3 * Math.sin(now / 60 + t.sprite.x), glow: 0.5, shadows: false })
    for (const h of pickups()) add({ x: h.sprite.x, y: h.sprite.y, radius: 34, color: 0xff8b9a, intensity: 1 + 0.3 * Math.sin(now / 280), glow: 0.5, shadows: false })
    const b = boss()
    if (!b?.active) return
    const w = b.warning
    add({ x: b.x, y: b.y, radius: 60, color: b.hp < b.maxHp * 0.25 ? 0xff5030 : 0xb8a0ff, intensity: 0.7, glow: 0.15 })
    if (!w) return
    if (w.kind === 'charge') for (let d = 16; d <= 120; d += 26) add({ x: b.x + w.x * d, y: b.y + w.y * d, radius: 30, color: DANGER, intensity: 1.7 * pulse, glow: 0.25, shadows: false })
    else if (w.kind === 'sweep') for (const a of [-0.8, 0, 0.8]) {
      const c = Math.cos(a), s = Math.sin(a)
      add({ x: b.x + (w.x * c - w.y * s) * 30, y: b.y + (w.x * s + w.y * c) * 30, radius: 34, color: DANGER, intensity: 1.3 * pulse, glow: 0.2, shadows: false })
    }
    else add({ x: b.x, y: b.y, radius: 64, color: DANGER, intensity: 1.8 * pulse, glow: 0.3, shadows: false })
  }

  /** A drop falls from the ceiling and breaks on the floor. */
  private drip(p: { x: number; y: number }) {
    const { air, scene } = this
    air.dot(p.x, p.y - 44, { vy: 130, ttl: 340, colors: [0x9ce8dc], alpha: 0.8 })
    scene.time.delayedCall(330, () => {
      for (const s of [-1, 1]) air.dot(p.x, p.y, { vx: s * 14, vy: -22, gravity: 160, floor: p.y + 1, ttl: 300, colors: [0x9ce8dc, 0x4fb3a9], depth: -1 })
    })
  }

  private shaft(x: number) {
    const { scene } = this
    const W = 92, H = 140
    const key = ditherTexture(scene, 'fx-shaft', W, H, (px, py) => {
      const middle = 22 + (py / H) * 48, half = 9 + (py / H) * 9
      const edge = 1 - Math.abs(px - middle) / half
      return edge <= 0 ? 0 : Math.min(0.5, edge * 0.8) * (1 - py / H) ** 0.6
    })
    const beam = scene.add.image(x, 16, key).setOrigin(0.25, 0).setTint(0x8fd3ff).setAlpha(0.34).setBlendMode(Phaser.BlendModes.ADD).setDepth(24)
    if (!this.air.calm) scene.tweens.add({ targets: beam, alpha: 0.14, duration: 2600 + x * 9, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [6] })
    this.things.push(beam)
    this.light({ x: x + 34, y: 112, radius: 52, color: 0x8fd3ff, intensity: 0.8, glow: 0.08, shadows: false })
    this.light({ x: x + 4, y: 40, radius: 40, color: 0xc8e8ff, intensity: 0.5, glow: 0.05, shadows: false })
  }
}
