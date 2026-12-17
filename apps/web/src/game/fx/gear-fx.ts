import Phaser from 'phaser'
import { getSettings } from '../../settings'
import type { Player } from '../entities/Player'
import { jagged, swingPose, type SwingKind } from '../logic/gear-pose'
import { rentalState } from '../rental-state'
import { shake } from './effects'
import type { LightHandle } from './lighting'
import type { DungeonFx } from './lighting-dungeon'

type Point = { x: number; y: number }
type Sprite = Phaser.GameObjects.Sprite
type Flame = { sprite: Sprite; scorch: Sprite; untilMs: number }
type PlayOptions = { angle?: number; flipY?: boolean; flipX?: boolean; depth?: number; origin?: [number, number]; follow?: Sprite; fps?: number }

/** Where the hand holds the item (share of its width) and how far it leans from the facing while nothing happens. */
const HELD: Record<string, { grip: number; rest: number }> = {
  'vault-blade': { grip: 0.14, rest: -38 },
  'storm-spear': { grip: 10 / 38, rest: -58 },
  'ember-keris': { grip: 0.14, rest: -32 },
}
const STORM = [0xffffff, 0x8fd3ff, 0x5aa9e6, 0xc17be8]
const EMBER = [0xffffff, 0xf2c14e, 0xf2a541, 0xe5534b, 0x8c2727]
const RATTAN = [0xf2c14e, 0xc77228, 0x8f4b22]
const TEAL = [0xffffff, 0x9ce8dc, 0x4fb3a9, 0x2f6e6b]
const ECHO = [0xf2c14e, 0xa8d46f, 0x7bc96f]
/** The fire path covers the stretch of the roll that really burns enemies. */
const PATH_MS = 225, PATH_STEP = 8
const BOLT_GAP_MS = 40
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Everything the hero's gear shows: the item in the hand, its hits and its tricks. Only looks; it never decides a hit. */
export class GearFx {
  private held: Sprite
  private shield: Sprite
  private wings: Sprite[]
  private lantern: Sprite
  private lanternAt: Point = { x: 0, y: 0 }
  private lanternLight?: LightHandle
  private live: Phaser.GameObjects.Group
  private followers: { sprite: Sprite; of: Sprite; dx: number; dy: number }[] = []
  private flames: Flame[] = []
  private orbs: Sprite[] = []
  private marks = new Map<Sprite, Sprite>()
  /** Own clock: stands still while the game is paused, and so does everything queued on it. */
  private clock = 0
  private queue: { at: number; run: () => void }[] = []
  private gear: string | null = null
  private weapon = ''
  private swinging?: { kind: SwingKind; at: number; angle: number; side: 1 | -1 }
  private side: 1 | -1 = -1
  private charged = 0
  private sparkAt = 0
  private sparks: Sprite[] = []
  private raised = false
  private struckAt = -Infinity
  private path?: { untilMs: number; burnMs: number; last?: Point }
  private ghostUntil = 0
  private ghostAt = 0

  constructor(private scene: Phaser.Scene, private player: Player, private fx: DungeonFx, private enemies: () => readonly Sprite[]) {
    const item = (frame: string, depth: number) => scene.add.sprite(player.x, player.y, 'gear-fx', frame).setDepth(depth).setVisible(false)
    this.live = scene.add.group()
    this.held = item('held-vault-blade-0', 5.5)
    this.shield = item('held-rattan-ward-0', 5.6)
    this.wings = [item('sandal-wing-0', 4.9), item('sandal-wing-0', 5.4)]
    for (const w of this.wings) w.play('gear-fx:sandal-wing')
    this.lantern = item('held-lantern-0', 5.7).play('gear-fx:held-lantern')
    for (const s of [this.held, this.shield]) fx.lights.lit(s, 0.85)
    const step = (_t: number, delta: number) => this.step(delta)
    scene.events.on('postupdate', step)
    scene.events.once('shutdown', () => scene.events.off('postupdate', step))
  }

  /** Flames that burn right now, for the light they give. Neighbours share one light. */
  get fires(): Point[] { return this.flames.filter((_, i) => i % 2 === 0).map((f) => ({ x: f.sprite.x, y: f.sprite.y - 6 })) }

  /** A hit starts: the item in the hand moves and draws its shape. */
  swing(weapon: string, facing: Phaser.Math.Vector2, heavy: boolean) {
    const p = this.player
    const angle = facing.angle()
    this.side = heavy || this.side === -1 ? 1 : -1
    // A swing that starts from above on the right must also start from above on the left.
    const side = (Math.cos(angle) < -0.01 ? -this.side : this.side) as 1 | -1
    const kind: SwingKind = weapon === 'storm-spear' ? 'thrust' : weapon === 'ember-keris' ? 'cut' : heavy ? 'heavy' : 'slash'
    this.swinging = { kind, at: this.clock, angle, side }
    if (heavy) this.side = -1 // the next combo starts from above again
    const flipY = side < 0
    if (kind === 'thrust') {
      this.after(33, () => {
        this.play('spear-streak', p.x + Math.cos(angle) * 25, p.y + 2 + Math.sin(angle) * 25, { angle, follow: p, depth: 5.4 })
        for (let i = 0; i < 4; i++) this.fx.air.dot(p.x + Math.cos(angle) * 34, p.y + 2 + Math.sin(angle) * 34, { vx: Math.cos(angle) * 60 + rand(-30, 30), vy: Math.sin(angle) * 60 + rand(-30, 30), ttl: rand(120, 260), colors: STORM })
      })
    } else if (kind === 'cut') {
      this.after(17, () => this.play('keris-cut', p.x + Math.cos(angle) * 14, p.y + 1 + Math.sin(angle) * 14, { angle, flipY, follow: p, depth: 5.4 }))
    } else {
      this.after(kind === 'heavy' ? 50 : 17, () => this.play(kind === 'heavy' ? 'vault-heavy' : 'vault-arc', p.x + Math.cos(angle) * 4, p.y + 1 + Math.sin(angle) * 4, { angle, flipY, follow: p, depth: 5.4 }))
    }
  }

  /** The hit landed on something standing at (x, y). */
  hit(weapon: string, x: number, y: number, heavy: boolean) {
    const { air, lights } = this.fx
    const a = Math.atan2(y - this.player.y, x - this.player.x)
    const spray = (n: number, v: number, colors: readonly number[], gravity = 0) => {
      for (let i = 0; i < n; i++) { const d = a + rand(-0.8, 0.8); air.dot(x, y, { vx: Math.cos(d) * rand(v * 0.4, v), vy: Math.sin(d) * rand(v * 0.4, v) - (gravity ? 40 : 0), gravity, floor: y + rand(4, 10), ttl: rand(180, 420), size: i % 4 ? 1 : 2, colors }) }
    }
    if (weapon === 'ember-keris') {
      spray(9, 110, EMBER, 180)
      this.after(60, () => this.play('ember-burst', x, y, { depth: 5.35, angle: Math.round(rand(0, 3)) * (Math.PI / 2) })) // the cut first, then the fire it leaves
      lights.flash(x, y, 0xff8a30, 26, 90, 0.8)
    } else if (weapon === 'storm-spear') spray(5, 90, STORM)
    else if (heavy) { spray(10, 130, [0xffffff, 0xf2c14e, 0xf2a541, 0x8f4b22], 160); shake(this.scene, 'kill') }
    else spray(4, 80, [0xffffff, 0xf2e9d8, 0x9691ab])
  }

  /** Storm Spear: how many of the hits towards the lightning are stored in the tip (0 to 2). */
  charge(count: number) {
    if (count > this.charged) this.after(300, () => this.ring(this.tip(), count === 2 ? 12 : 6, count === 2 ? 75 : 45, STORM)) // once the tip is up again
    this.charged = count
  }

  /** Storm Spear, third hit: lightning strikes the first target and jumps through the others one by one. */
  storm(targets: readonly Sprite[]) {
    const start = targets.map((t) => ({ x: t.x, y: t.y }))
    // The hit throws its victims back, so every bolt aims at where they are by then.
    const at = (i: number): Point => (targets[i].active ? { x: targets[i].x, y: targets[i].y } : start[i])
    this.after(40, () => {
      const p = at(0)
      this.play('storm-strike', p.x, p.y + 7, { origin: [0.5, 1], depth: 7 })
      this.fx.bolt(p.x, p.y)
    })
    this.after(70, () => { const p = at(0); this.play('storm-burst', p.x, p.y, { depth: 7.1 }); this.ring(p, 12, 100, STORM); this.crackle(targets[0], p) })
    for (let i = 1; i < targets.length; i++) this.after(90 + i * BOLT_GAP_MS, () => {
      const p = at(i)
      this.bolt(at(i - 1), p)
      this.fx.bolt(p.x, p.y)
      this.ring(p, 6, 70, STORM)
      this.crackle(targets[i], p)
    })
  }

  /** A roll starts. `second` is the extra roll of the Wind Sandals. `burnMs` is how long the fire of the Ember Keris stays. */
  roll(second: boolean, burnMs: number) {
    const p = this.player
    const angle = p.facing.angle()
    this.swinging = undefined
    if (this.gear === 'ember-keris') this.path = { untilMs: this.scene.time.now + PATH_MS, burnMs }
    if (this.gear !== 'wind-sandals') return
    const streak = (off: number) => this.play('wind-streak', p.x - Math.cos(angle) * 14 - Math.sin(angle) * off, p.y + 3 - Math.sin(angle) * 14 + Math.cos(angle) * off, { angle, depth: 4.7, flipY: off > 0 })
    if (!second) { for (const ms of [30, 130]) this.after(ms, () => streak(0)); return }
    this.play('wind-burst', p.x, p.y + 2, { angle, depth: 5.3 })
    this.ring({ x: p.x, y: p.y + 4 }, 16, 120, TEAL)
    this.after(40, () => { streak(-8); streak(8) })
    for (const ms of [110, 200]) this.after(ms, () => streak(0))
    if (this.fx.air.calm) return
    this.ghostUntil = this.clock + 280
    for (let i = 0; i < 5; i++) {
      const a = angle + Math.PI + rand(-1.3, 1.3), far = rand(14, 30)
      const f = this.add('feather', p.x, p.y + 2, { depth: 5.2, flipX: i % 2 === 0 })
      this.scene.tweens.add({ targets: f, x: p.x + Math.cos(a) * far, duration: 700, ease: 'Cubic.easeOut' })
      this.scene.tweens.chain({ targets: f, tweens: [{ y: p.y - rand(8, 18) + Math.sin(a) * far * 0.6, duration: 220, ease: 'Cubic.easeOut' }, { y: p.y + 8 + Math.sin(a) * far * 0.6, duration: 620, ease: 'Sine.easeIn' }], onComplete: () => f.destroy() })
    }
  }

  /** Rattan Ward: a shot bounces off the shield. */
  reflected(orb: Sprite) {
    const a = this.player.facing.angle()
    const x = this.player.x + Math.cos(a) * 13, y = this.player.y + 2 + Math.sin(a) * 13
    this.struckAt = this.clock
    this.orbs.push(orb)
    this.play('ward-burst', x, y, { angle: a, depth: 6 })
    for (let i = 0; i < 12; i++) { const d = a + rand(-1.4, 1.4); this.fx.air.dot(x, y, { vx: Math.cos(d) * rand(40, 120), vy: Math.sin(d) * rand(40, 120) - 50, gravity: 240, floor: y + rand(4, 12), ttl: rand(400, 800), size: i % 3 ? 1 : 2, colors: [RATTAN[i % 3]] }) }
  }

  /** Ends every effect at once: a new room, or the rental is over. */
  clear() {
    this.queue = []
    this.followers = []
    this.orbs = []
    this.flames = []
    this.path = undefined
    this.swinging = undefined
    this.ghostUntil = 0
    this.raised = false
    for (const m of this.marks.values()) m.destroy()
    this.marks.clear()
    this.live.clear(true, true)
    this.lanternAt = { x: this.player.x, y: this.player.y - 8 }
  }

  private after(ms: number, run: () => void) { this.queue.push({ at: this.clock + ms, run }) }

  private add(anim: string, x: number, y: number, o: PlayOptions = {}): Sprite {
    const s = this.scene.add.sprite(Math.round(x), Math.round(y), 'gear-fx').play({ key: `gear-fx:${anim}`, ...(o.fps ? { frameRate: o.fps } : {}) })
      .setRotation(o.angle ?? 0).setFlip(o.flipX ?? false, o.flipY ?? false).setDepth(o.depth ?? 6).setOrigin(...(o.origin ?? [0.5, 0.5]))
    this.live.add(s)
    if (o.follow) this.followers.push({ sprite: s, of: o.follow, dx: s.x - o.follow.x, dy: s.y - o.follow.y })
    return s
  }

  /** Plays an effect once. */
  private play(anim: string, x: number, y: number, o: PlayOptions = {}) {
    const s = this.add(anim, x, y, o)
    s.once('animationcomplete', () => s.destroy())
    return s
  }

  /** Grains thrown outwards in a flat circle. */
  private ring(at: Point, count: number, speed: number, colors: readonly number[]) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.2, 0.2), v = speed * rand(0.6, 1)
      this.fx.air.dot(at.x, at.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, ttl: rand(160, 340), size: i % 3 ? 1 : 2, colors })
    }
  }

  /** Sparks that stay on a victim for a moment. */
  private crackle(who: Sprite, at: Point) {
    const s = this.add('spear-charge', at.x, at.y, { depth: 6.5, ...(who.active ? { follow: who } : {}) })
    this.after(360, () => s.destroy())
  }

  /** Thick jagged bolt: two shapes in a row, then only pieces of it. */
  private bolt(from: Point, to: Point) {
    const g = this.scene.add.graphics().setDepth(7)
    this.live.add(g)
    const draw = (thin: boolean) => {
      const line = jagged(from, to, 7)
      g.clear()
      const dot = (color: number, size: number, keep = (_: number) => true) => { g.fillStyle(color); line.forEach((p, i) => { if (keep(i)) g.fillRect(p.x - (size >> 1), p.y - (size >> 1), size, size) }) }
      if (thin) { dot(0x5aa9e6, 2, (i) => i % 9 < 5); dot(0xffffff, 1, (i) => i % 9 < 3); return }
      dot(0x284b7a, 5); dot(0x5aa9e6, 4); dot(0x8fd3ff, 3); dot(0xffffff, 2)
      g.fillStyle(0xc17be8) // side branches
      for (let k = 1; k < 4; k++) { const p = line[Math.floor((line.length * k) / 4)]; const s = k % 2 ? 1 : -1; for (const q of jagged(p, { x: p.x + rand(4, 9) * s, y: p.y + rand(5, 10) * s }, 3)) g.fillRect(q.x, q.y, 1, 1) }
    }
    draw(false)
    if (!this.fx.air.calm && getSettings().flashes) this.after(50, () => draw(false))
    this.after(110, () => draw(true))
    this.after(170, () => g.destroy())
  }

  private tip(): Point {
    const far = this.held.width * (1 - this.held.originX) - 4
    return { x: this.held.x + Math.cos(this.held.rotation) * far, y: this.held.y + Math.sin(this.held.rotation) * far }
  }

  private step(delta: number) {
    if (this.scene.anims.paused || !this.player.active) return
    const dt = Math.min(delta, 50)
    this.clock += dt
    const gear = rentalState.active ? rentalState.gearId : null
    if (gear !== this.gear) this.change(gear)
    const due = this.queue.filter((q) => q.at <= this.clock)
    if (due.length) { this.queue = this.queue.filter((q) => q.at > this.clock); for (const q of due) q.run() }
    this.followers = this.followers.filter((f) => f.sprite.active && f.of.active)
    for (const f of this.followers) f.sprite.setPosition(Math.round(f.of.x + f.dx), Math.round(f.of.y + f.dy))
    this.holdItem(dt)
    this.holdShield()
    this.sandals()
    this.burn()
    this.lanternStep(dt)
    this.orbs = this.orbs.filter((o) => o.active)
    for (const o of this.orbs) for (let i = 0; i < 2; i++) this.fx.air.dot(o.x + rand(-2, 1), o.y + rand(-2, 1), { ttl: rand(140, 300), size: i ? 1 : 3, colors: TEAL, depth: 3.9 })
  }

  /** The rental started or ended: the old item is gone within the same frame. */
  private change(gear: string | null) {
    const ended = this.gear
    this.gear = gear
    this.clear()
    this.lanternLight?.destroy()
    this.lanternLight = undefined
    this.lantern.setVisible(gear === 'lantern-of-echoes')
    if (gear === 'lantern-of-echoes') this.lanternLight = this.fx.lights.addLight({ x: this.player.x, y: this.player.y, radius: 54, color: 0xd8e07a, intensity: 1.15, flicker: 0.6, glow: 0.25, shadows: false })
    if (ended) this.ring(this.player, 10, 50, [0xf2e9d8, 0xa79f8f, 0x6e6559])
  }

  private holdItem(dt: number) {
    const p = this.player, { held } = this
    const weapon = p.weapon().id
    if (weapon !== this.weapon) { this.weapon = weapon; held.play(`gear-fx:held-${weapon}`).setOrigin(HELD[weapon].grip, 0.5) }
    const face = p.flipX ? -1 : 1
    const aim = p.facing.angle()
    const s = this.swinging
    const pose = s && swingPose(s.kind, this.clock - s.at)
    if (s && !pose) this.swinging = undefined
    // The body dips on every second frame of the walk, and the hand with it.
    const bob = /-[13]$/.test(p.frame.name) ? 1 : 0
    if (s && pose) {
      const a = s.angle + Phaser.Math.DegToRad(pose.deg) * s.side
      held.setRotation(a).setPosition(Math.round(p.x + Math.cos(a) * (5 + pose.reach)), Math.round(p.y + 2 + Math.sin(a) * (5 + pose.reach)))
    } else {
      const lean = Phaser.Math.DegToRad(HELD[weapon].rest)
      const rest = p.blocking ? (face > 0 ? -2 : -1.14) // over the shoulder, out of the shield's way
        : p.facing.y > 0.8 ? (face > 0 ? 0.9 : Math.PI - 0.9) : face > 0 ? lean : Math.PI - lean
      held.setRotation(Phaser.Math.Angle.RotateTo(held.rotation, rest, dt * 0.025)).setPosition(Math.round(p.x) + face * (p.blocking ? -4 : 5), Math.round(p.y) + 3 + bob)
    }
    const up = p.blocking || Math.sin(s && pose ? held.rotation : aim) < -0.6
    held.setFlipY(Math.cos(held.rotation) < 0).setDepth(up ? 4.9 : 5.5).setVisible(p.visible && !p.dodging).setAlpha(p.alpha)
    this.sparks = this.sparks.filter((q) => q.active)
    if (this.sparks.length) { const t = this.tip(); for (const q of this.sparks) q.setPosition(Math.round(t.x), Math.round(t.y)).setVisible(held.visible) }
    if (weapon === 'storm-spear' && this.charged > 0 && held.visible && this.clock >= this.sparkAt && !this.swinging) {
      const t = this.tip()
      const strong = this.charged === 2
      const spark = this.play('spear-charge', t.x, t.y, { depth: 5.8, fps: strong ? 24 : 16, angle: Math.floor(rand(0, 4)) * (Math.PI / 2) })
      this.sparks.push(spark)
      // The second charge never stops crackling and runs down the shaft.
      this.sparkAt = this.clock + (strong ? 90 : 420)
      if (strong) {
        const k = rand(0.3, 0.8)
        this.fx.air.dot(held.x + (t.x - held.x) * k, held.y + (t.y - held.y) * k, { vx: rand(-22, 22), vy: rand(-30, 6), ttl: rand(160, 300), size: Math.random() < 0.4 ? 2 : 1, colors: STORM })
      }
    }
  }

  private holdShield() {
    const p = this.player, { shield } = this
    const own = this.gear === 'rattan-ward' && p.visible && !p.dodging
    shield.setVisible(own).setAlpha(p.alpha)
    if (!own) { this.raised = false; return }
    const a = p.facing.angle()
    if (!p.blocking) {
      // Carried on the back arm.
      const face = p.flipX ? -1 : 1
      shield.setFrame('held-rattan-ward-0').setRotation(0).setFlip(face > 0, false).setPosition(Math.round(p.x) - face * 5, Math.round(p.y) + 1).setDepth(p.facing.y < -0.6 ? 5.6 : 4.8)
      this.raised = false
      return
    }
    if (!this.raised) {
      this.raised = true
      this.struckAt = -Infinity
      this.swinging = undefined
      this.play('ward-raise', p.x + Math.cos(a) * 10, p.y + 1 + Math.sin(a) * 10, { angle: a, flipY: Math.cos(a) < 0, follow: p, depth: 5.9 })
    }
    const since = this.clock - this.struckAt
    const hit = since < 130
    const push = hit ? -3 : 0, jolt = hit && !this.fx.air.calm ? (Math.floor(since / 25) % 2 ? 1 : -1) : 0
    const d = 10 + push
    shield.setFrame(`held-rattan-ward-${hit ? 1 : 0}`).setRotation(a).setFlip(false, Math.cos(a) < 0).setDepth(Math.sin(a) < -0.6 ? 4.9 : 5.6)
      .setPosition(Math.round(p.x + Math.cos(a) * d - Math.sin(a) * jolt), Math.round(p.y + 1 + Math.sin(a) * d + Math.cos(a) * jolt))
  }

  private sandals() {
    const p = this.player
    const face = p.flipX ? -1 : 1
    const ready = this.gear === 'wind-sandals' && p.visible && !p.dodging && p.secondRollReady
    const now = ready && p.rolledOnce
    this.wings.forEach((w, i) => {
      w.setVisible(ready).setFlipX(face < 0).setPosition(Math.round(p.x) - face * (i ? 7 : 5), Math.round(p.y) + (i ? 5 : 1)).setAlpha(p.alpha)
      w.anims.timeScale = now ? 2.5 : 1 // the second roll counts only now
    })
    if (now && Math.random() < 0.4) this.fx.air.dot(p.x - face * 5 + rand(-3, 3), p.y + 7, { vx: -face * 20, vy: rand(-16, -4), ttl: 220, colors: TEAL })
    if (this.clock < this.ghostUntil && this.clock >= this.ghostAt) {
      this.ghostAt = this.clock + 55
      const ghost = this.scene.add.sprite(Math.round(p.x), Math.round(p.y), p.texture.key, 'walk-0').setFlipX(p.flipX).setDepth(4.9).setTint(0x9ce8dc).setAlpha(0.95)
      this.live.add(ghost)
      this.scene.tweens.add({ targets: ghost, alpha: 0.2, duration: 650, ease: 'Stepped', easeParams: [4], onComplete: () => ghost.destroy() })
    }
  }

  /** The burning path of the Ember Keris grows behind the roll and dies in the order it was lit. */
  private burn() {
    const now = this.scene.time.now // the clock of the fire's damage
    const p = this.player, { path } = this
    if (path && now >= path.untilMs) this.path = undefined
    else if (path) {
      // Evenly spaced along the way, however far the hero moved in this frame.
      path.last ??= { x: p.x - p.facing.x * PATH_STEP, y: p.y - p.facing.y * PATH_STEP }
      for (let far = Math.hypot(p.x - path.last.x, p.y - path.last.y); far >= PATH_STEP; far -= PATH_STEP) {
        path.last.x += ((p.x - path.last.x) * PATH_STEP) / far
        path.last.y += ((p.y - path.last.y) * PATH_STEP) / far
        this.ignite(path.last.x, path.last.y, now + path.burnMs)
      }
    }
    this.flames = this.flames.filter((f) => {
      if (now < f.untilMs) { if (Math.random() < 0.02) this.fx.air.sparks(f.sprite.x, f.sprite.y - 12, 1); return true }
      f.sprite.play('gear-fx:flame-out').once('animationcomplete', () => f.sprite.destroy())
      f.scorch.setFrame('scorch-1')
      this.after(900, () => f.scorch.destroy())
      return false
    })
  }

  /** One flame of the path with the burnt floor below it. */
  private ignite(x: number, y: number, untilMs: number) {
    const odd = this.flames.length % 2 === 1
    const scorch = this.scene.add.sprite(Math.round(x), Math.round(y) + 7, 'gear-fx', 'scorch-0').setDepth(-4.5).setFlipX(odd)
    this.live.add(scorch)
    const sprite = this.add('flame', x, y + (odd ? 10 : 8), { origin: [0.5, 1], depth: 1 + y / 1000, flipX: odd })
    sprite.anims.setProgress(rand(0, 0.99))
    this.flames.push({ sprite, scorch, untilMs })
    this.fx.air.sparks(x, y + 4, 1)
  }

  /** Lantern of Echoes: hangs in the air next to the hero and answers every warning. */
  private lanternStep(dt: number) {
    if (this.gear !== 'lantern-of-echoes') return
    const p = this.player, l = this.lantern, at = this.lanternAt
    const face = p.flipX ? -1 : 1
    const k = 1 - Math.exp(-dt / 90)
    at.x += (p.x - face * 13 - at.x) * k
    at.y += (p.y - 8 + Math.sin(this.clock / 420) * 2 - at.y) * k
    l.setPosition(Math.round(at.x), Math.round(at.y)).setVisible(p.visible)
    if (this.lanternLight) { this.lanternLight.x = l.x; this.lanternLight.y = l.y }
    for (const [e, mark] of this.marks) if (!e.active || !warning(e)) { mark.destroy(); this.marks.delete(e) }
    for (const e of this.enemies()) {
      if (!e.active || !warning(e)) continue
      let mark = this.marks.get(e)
      if (!mark) {
        this.marks.set(e, (mark = this.add('echo-mark', e.x, e.y, { depth: 8 })))
        this.play('echo-ring', l.x, p.y + 7, { depth: -1 })
        // The echo runs over the floor from the lantern to the enemy.
        for (let i = 0; i < 9; i++) this.fx.air.dot(l.x, p.y + 4, { vx: ((e.x - l.x) / 0.26) * (1 - i * 0.07), vy: ((e.y - p.y) / 0.26) * (1 - i * 0.07), ttl: 260, size: i < 3 ? 2 : 1, colors: ECHO })
      }
      mark.setPosition(Math.round(e.x), Math.round(e.y - e.displayHeight / 2 - 7))
    }
  }
}

const warning = (e: Sprite) => !!e.anims.currentAnim?.key.endsWith(':telegraph')
