import Phaser from 'phaser'
import type { Lighting } from './lighting'

/** Cheap living air: pooled one-pixel particles, dithered fog and soft shadows under characters. Works in any scene, with or without light. */
type Dot = { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; gravity: number; floor: number; sway: number; born: number; ttl: number; colors: readonly number[]; alpha: number; lit: boolean; busy: boolean }
export type DotOptions = {
  vx?: number; vy?: number
  /** Pixels per second squared; debris falls back to `floor` and stays there. */
  gravity?: number; floor?: number
  sway?: number; ttl?: number; size?: 1 | 2 | 3
  /** Walks through these colours over its life. */
  colors: readonly number[]
  alpha?: number
  /** Only as bright as the light of its place: dust that shows up in the beam of a torch. */
  lit?: boolean
  depth?: number
}
type Shadowed = Phaser.GameObjects.GameObject & { x: number; y: number; alpha: number; visible: boolean }
type Fog = { img: Phaser.GameObjects.Image; vx: number; phase: number }

const POOL = 220
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Draws a small dithered texture once (white takes a tint; the canvas renderer has no tints, so what must be dark is drawn dark); `ink` gives the coverage (0 to 1) of a pixel. */
export function ditherTexture(scene: Phaser.Scene, key: string, w: number, h: number, ink: (x: number, y: number) => number, color = '#ffffff'): string {
  if (scene.textures.exists(key)) return key
  const t = scene.textures.createCanvas(key, w, h)!
  t.context.fillStyle = color
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink(x, y) > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16) t.context.fillRect(x, y, 1, 1)
  t.refresh()
  return key
}
const oval = (w: number, h: number, hard: number) => (x: number, y: number) => (1 - Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2))) * hard

export class Ambience {
  private dots: Dot[] = []
  private fog: Fog[] = []
  private emitters: { every: number; next: number; fire: () => void }[] = []
  private shadows = new Map<Shadowed, { img: Phaser.GameObjects.Image; dy: number }>()
  private now = 0
  readonly calm = reducedMotion()

  constructor(private scene: Phaser.Scene, private lights: Lighting) {
    ditherTexture(scene, 'fx-dot', 1, 1, () => 1)
    ditherTexture(scene, 'fx-shadow-s', 10, 4, oval(10, 4, 3), '#0b0a0f')
    ditherTexture(scene, 'fx-shadow', 14, 5, oval(14, 5, 2.6), '#0b0a0f')
    ditherTexture(scene, 'fx-shadow-l', 28, 8, oval(28, 8, 2.6), '#0b0a0f')
    ditherTexture(scene, 'fx-fog', 72, 18, oval(72, 18, 0.5))
    scene.events.on('update', this.update, this)
    scene.events.once('shutdown', () => scene.events.off('update', this.update, this))
  }

  /** Runs `fire` about every `everyMs` until clear(). Decorative, so it runs at a third of the pace when motion is reduced. */
  every(everyMs: number, fire: () => void) {
    const every = this.calm ? everyMs * 3 : everyMs
    this.emitters.push({ every, next: this.now + Math.random() * every, fire })
  }

  /** Forgets emitters, fog and flying dots (between rooms). Shadows stay with their characters. */
  clear() {
    this.emitters = []
    for (const f of this.fog) f.img.destroy()
    this.fog = []
    for (const d of this.dots) { d.busy = false; d.img.setVisible(false) }
  }

  dot(x: number, y: number, o: DotOptions) {
    let d = this.dots.find((p) => !p.busy)
    if (!d) {
      if (this.dots.length >= POOL) return
      d = { img: this.scene.add.image(0, 0, 'fx-dot').setOrigin(0) } as Dot
      this.dots.push(d)
    }
    Object.assign(d, { x, y, vx: 0, vy: 0, gravity: 0, floor: Infinity, sway: 0, ttl: 600, alpha: 1, lit: false, ...o, born: this.now, busy: true })
    d.img.setScale(o.size ?? 1).setDepth(o.depth ?? 22).setPosition(Math.round(x), Math.round(y)).setTint(o.colors[0]).setAlpha(0).setVisible(true)
  }

  /** Slow fog low over the floor inside a rectangle. */
  fogBank(x: number, y: number, w: number, h: number, count: number, color: number, alpha: number) {
    for (let i = 0; i < count; i++) {
      const img = this.scene.add.image(rand(x, x + w), rand(y, y + h), 'fx-fog').setTint(color).setAlpha(alpha).setDepth(-3).setFlipX(i % 2 === 0)
      this.fog.push({ img, vx: rand(2, 5) * (i % 2 ? 1 : -1), phase: Math.random() * 6 })
      img.setData('range', [x + 36, x + w - 36])
    }
  }

  /** Soft shadow that follows a character. `dy` is the distance from its middle to its feet. */
  shadow(of: Shadowed, size: 's' | 'm' | 'l' = 'm', dy = 7) {
    const img = this.scene.add.image(of.x, of.y + dy, size === 'm' ? 'fx-shadow' : `fx-shadow-${size}`).setDepth(-4)
    this.shadows.set(of, { img, dy })
    of.once('destroy', () => { img.destroy(); this.shadows.delete(of) })
  }

  /** Two grains kicked up behind a step. */
  step(x: number, y: number) {
    for (let i = 0; i < 2; i++) this.dot(x + rand(-3, 3), y, { vx: rand(-8, 8), vy: rand(-12, -4), ttl: rand(220, 380), colors: [0xa79f8f, 0x6e6559], alpha: 0.6, lit: true, depth: -1 })
  }

  /** Flat ring of dust where a roll ends. */
  landing(x: number, y: number) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      this.dot(x + Math.cos(a) * 4, y + Math.sin(a) * 2, { vx: Math.cos(a) * rand(22, 36), vy: Math.sin(a) * rand(9, 15) - 3, ttl: rand(240, 400), size: i % 3 ? 1 : 2, colors: [0xa79f8f, 0x6e6559], alpha: 0.8, lit: true, depth: -1 })
    }
  }

  /** Bits that fly off, drop to the floor and lie there for a moment. */
  debris(x: number, y: number, colors: readonly number[], count = 9) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), v = rand(18, 52)
      this.dot(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rand(30, 70), gravity: 260, floor: y + rand(2, 10), ttl: rand(600, 1100), size: i % 4 ? 1 : 2, colors: [colors[i % colors.length]], lit: true, depth: 2 })
    }
  }

  sparks(x: number, y: number, count: number, push = 0) {
    for (let i = 0; i < count; i++) this.dot(x + rand(-2, 2), y + rand(-2, 2), { vx: push + rand(-10, 10), vy: rand(-34, -12), sway: 6, ttl: rand(350, 800), colors: [0xffffff, 0xf2c14e, 0xf2a541, 0xe5534b, 0x8c2727] })
  }

  smoke(x: number, y: number) {
    this.dot(x + rand(-1, 1), y, { vx: rand(-2, 2), vy: rand(-12, -7), sway: 4, ttl: rand(900, 1500), size: Math.random() < 0.5 ? 1 : 2, colors: [0x6d6882, 0x4f4a61, 0x3a3547], alpha: 0.35 })
  }

  private update(_t: number, delta: number) {
    if (this.scene.anims.paused) return
    const dt = Math.min(delta, 50)
    this.now += dt
    const s = dt / 1000
    for (const e of this.emitters) if (this.now >= e.next) { e.next = this.now + e.every * rand(0.5, 1.5); e.fire() }
    for (const d of this.dots) {
      if (!d.busy) continue
      const t = (this.now - d.born) / d.ttl
      if (t >= 1) { d.busy = false; d.img.setVisible(false); continue }
      if (d.gravity) {
        d.vy += d.gravity * s
        if (d.y >= d.floor && d.vy > 0) { d.vy *= -0.35; d.vx *= 0.5; d.y = d.floor; if (Math.abs(d.vy) < 12) { d.vy = d.vx = 0; d.gravity = 0 } }
      }
      d.x += d.vx * s
      d.y += d.vy * s
      const x = Math.round(d.x + (d.sway ? Math.sin(this.now / 260 + d.born) * d.sway * 0.3 : 0)), y = Math.round(d.y)
      // Four alpha steps, no smooth fade.
      let a = d.alpha * Math.min(1, Math.ceil(Math.min(t * 8, (1 - t) * 3) * 4) / 4)
      if (d.lit) { const l = this.lights.sampleLight(x, y); a *= Math.min(1, Math.max(l[0], l[1], l[2]) * 0.8) }
      d.img.setPosition(x, y).setAlpha(a).setTint(d.colors[Math.min(d.colors.length - 1, Math.floor(t * d.colors.length))])
    }
    for (const f of this.fog) {
      const [from, to] = f.img.getData('range') as [number, number]
      if (!this.calm) f.img.x += f.vx * s
      if (f.img.x > to) f.img.x = from
      if (f.img.x < from) f.img.x = to
      const l = this.lights.sampleLight(f.img.x, f.img.y)
      f.img.setVisible(Math.sin(this.now / 2600 + f.phase) > -0.75).setAlpha((0.1 + 0.12 * Math.min(1, l[1])) * Math.min(1, (f.img.x - from) / 30, (to - f.img.x) / 30)) // gone before it reaches a wall
    }
    for (const [of, sh] of this.shadows) sh.img.setPosition(Math.round(of.x), Math.round(of.y) + sh.dy).setVisible(of.visible).setAlpha(0.6 * Math.min(1, of.alpha * 1.4))
  }
}
