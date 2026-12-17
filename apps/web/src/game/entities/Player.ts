import Phaser from 'phaser'
import { isInvulnerable, nextCombo, tryDodge, type DodgeState, type PlayerTimers } from '../logic/combat'
import { footsteps, setListener } from '../audio/sound'
import { InputBuffer } from '../logic/input-buffer'
import { BLOCK_SPEED_MULTIPLIER } from '../logic/gear-effects'
import { firstPad, padEdges, readPad, type PadState } from '../logic/gamepad'
import { rentalState } from '../rental-state'
import { TUNING } from '../tuning'

type Action = 'attack' | 'dodge' | 'skill'

/** Player: movement, dodge-roll, combo and the rented gear's behaviour. */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body
  timers: PlayerTimers = { dodgeStartMs: -Infinity, hurtAtMs: -Infinity }
  facing = new Phaser.Math.Vector2(1, 0)
  hearts: number = TUNING.player.hearts * 2
  private combo: 0 | 1 | 2 = 0
  private dodgeState: DodgeState = { lastDodgeMs: -Infinity, extraSpent: false }
  private lastSwingMs = -Infinity
  private swingUntil = 0
  private dodgeDir = new Phaser.Math.Vector2()
  private buffer = new InputBuffer<Action>(TUNING.player.inputBufferMs)
  private keys: Record<string, Phaser.Input.Keyboard.Key>
  private pad: PadState | null = null
  readonly onAttack = new Phaser.Events.EventEmitter() // 'swing' (origin, facing, damage), 'skill' (facing)

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player')
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.body.setSize(10, 12).setOffset(3, 4).setCollideWorldBounds(true)
    this.play('player:idle')
    this.keys = scene.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,J,K,L,SPACE') as Record<string, Phaser.Input.Keyboard.Key>
    scene.input.keyboard!.on('keydown-J', () => this.buffer.push('attack', scene.time.now))
    scene.input.keyboard!.on('keydown-K', () => this.buffer.push('dodge', scene.time.now))
    scene.input.keyboard!.on('keydown-SPACE', () => this.buffer.push('dodge', scene.time.now))
    scene.input.keyboard!.on('keydown-L', () => this.buffer.push('skill', scene.time.now))
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) this.buffer.push('attack', scene.time.now)
      if (p.rightButtonDown()) this.buffer.push('skill', scene.time.now)
    })
  }

  /** Current weapon: the rented gear while its rental is active, otherwise the free Vault Blade. */
  weapon(): { id: string; range: number; swingMs: number; damage: (comboDamage: number) => number } {
    if (rentalState.active && rentalState.gearId === 'storm-spear') {
      const s = TUNING.gear.stormSpear
      return { id: 'storm-spear', range: s.range, swingMs: s.swingMs, damage: () => s.damage }
    }
    if (rentalState.active && rentalState.gearId === 'ember-keris') {
      const k = TUNING.gear.emberKeris
      return { id: 'ember-keris', range: 18, swingMs: k.swingMs, damage: () => k.damage }
    }
    const b = TUNING.player.vaultBlade
    return { id: 'vault-blade', range: b.range, swingMs: b.swingMs, damage: (d) => d }
  }

  /** Rattan Ward: holding the skill key raises the shield while the rental is active. */
  get blocking() {
    return rentalState.active && rentalState.gearId === 'rattan-ward' && (this.keys.L.isDown || this.scene.input.activePointer.rightButtonDown() || !!this.pad?.held.skill)
  }

  get invulnerable() { return isInvulnerable(this.timers, this.scene.time.now) }
  get dodging() { return this.scene.time.now - this.timers.dodgeStartMs < TUNING.player.dodge.durationMs }

  private get rollWindow() { return this.scene.time.now - this.dodgeState.lastDodgeMs <= TUNING.player.dodge.durationMs + TUNING.player.dodge.cooldownMs }
  /** Wind Sandals: the extra roll is not used up. */
  get secondRollReady() { return !this.dodgeState.extraSpent || !this.rollWindow }
  /** The first roll just happened and only the extra roll of the Wind Sandals is possible now. */
  get rolledOnce() { return !this.dodgeState.extraSpent && this.rollWindow }

  /** While paused: track held buttons so one held through the pause is not a fresh press on resume. */
  syncPad() { const raw = firstPad(); this.pad = raw ? readPad(raw) : null }

  update(now: number) {
    setListener(this.x, this.y)
    const k = this.keys
    const raw = firstPad()
    const pad = raw ? readPad(raw) : null
    if (pad) {
      const pressed = padEdges(this.pad?.held, pad.held)
      for (const a of ['attack', 'dodge', 'skill'] as const) if (pressed[a]) this.buffer.push(a, now)
    }
    this.pad = pad
    const input = new Phaser.Math.Vector2(
      Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown),
      Number(k.S.isDown || k.DOWN.isDown) - Number(k.W.isDown || k.UP.isDown),
    ).normalize()
    if (input.lengthSq() === 0 && pad) input.set(pad.move.x, pad.move.y)
    if (input.lengthSq() > 0) this.facing.copy(input)

    if (this.dodging) {
      this.play('player:roll', true)
      const d = TUNING.player.dodge
      this.body.setVelocity(this.dodgeDir.x * (d.distance / (d.durationMs / 1000)), this.dodgeDir.y * (d.distance / (d.durationMs / 1000)))
      return
    }
    const sandals = rentalState.active && rentalState.gearId === 'wind-sandals'
    const dodge = tryDodge(this.dodgeState, now, sandals)
    if (dodge.ok && this.buffer.consume('dodge', now)) {
      this.dodgeState = dodge.state
      this.timers.dodgeStartMs = now
      this.dodgeDir.copy(input.lengthSq() > 0 ? input : this.facing)
      this.scene.events.emit('player:dodge', this)
      return
    }
    if (now >= this.swingUntil && !this.blocking && this.buffer.consume('attack', now)) {
      const { step, damage } = nextCombo(this.combo, now - this.lastSwingMs)
      this.combo = step
      this.lastSwingMs = now
      const w = this.weapon()
      this.swingUntil = now + w.swingMs
      this.onAttack.emit('swing', new Phaser.Math.Vector2(this.x, this.y), this.facing.clone(), w.damage(damage), w)
    }
    // Rattan Ward blocks by holding the skill key (see `blocking`); other gear has no active skill, so the press is consumed.
    if (this.buffer.consume('skill', now)) this.onAttack.emit('skill', this.facing.clone())
    const slow = now < this.swingUntil ? 0.35 : this.blocking ? BLOCK_SPEED_MULTIPLIER : 1
    this.body.setVelocity(input.x * TUNING.player.speed * slow, input.y * TUNING.player.speed * slow)
    this.setAlpha(this.invulnerable ? 0.5 + 0.5 * Math.sin(now / 40) : 1)
    if (this.facing.x !== 0) this.setFlipX(this.facing.x < 0)
    this.play(input.lengthSq() > 0 ? 'player:walk' : 'player:idle', true)
    footsteps(this.scene, this.x, this.y)
  }

  hurt(halfHearts: number, now: number): boolean {
    if (isInvulnerable(this.timers, now)) return false
    this.timers.hurtAtMs = now
    this.hearts = Math.max(0, this.hearts - halfHearts)
    return true
  }
}
