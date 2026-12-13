import Phaser from 'phaser'
import { isInvulnerable, nextCombo, type PlayerTimers } from '../logic/combat'
import { InputBuffer } from '../logic/input-buffer'
import { rentalState } from '../rental-state'
import { TUNING } from '../tuning'

type Action = 'attack' | 'dodge' | 'skill'

/** Greybox player: real movement, dodge-roll and combo rules; sprites arrive with the art pass. */
export class Player extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.Body
  timers: PlayerTimers = { dodgeStartMs: -Infinity, hurtAtMs: -Infinity }
  facing = new Phaser.Math.Vector2(1, 0)
  hearts: number = TUNING.player.hearts * 2
  private combo: 0 | 1 | 2 = 0
  private lastSwingMs = -Infinity
  private swingUntil = 0
  private dodgeDir = new Phaser.Math.Vector2()
  private buffer = new InputBuffer<Action>(TUNING.player.inputBufferMs)
  private keys: Record<string, Phaser.Input.Keyboard.Key>
  readonly onAttack = new Phaser.Events.EventEmitter() // 'swing' (origin, facing, damage), 'skill' (facing)

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 10, 12, 0x5aa9e6)
    this.setStrokeStyle(1, 0xffffff)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.body.setCollideWorldBounds(true)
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
    const b = TUNING.player.vaultBlade
    return { id: 'vault-blade', range: b.range, swingMs: b.swingMs, damage: (d) => d }
  }

  get invulnerable() { return isInvulnerable(this.timers, this.scene.time.now) }
  private get dodging() { return this.scene.time.now - this.timers.dodgeStartMs < TUNING.player.dodge.durationMs }

  update(now: number) {
    const k = this.keys
    const input = new Phaser.Math.Vector2(
      Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown),
      Number(k.S.isDown || k.DOWN.isDown) - Number(k.W.isDown || k.UP.isDown),
    ).normalize()
    if (input.lengthSq() > 0) this.facing.copy(input)

    if (this.dodging) {
      const d = TUNING.player.dodge
      this.body.setVelocity(this.dodgeDir.x * (d.distance / (d.durationMs / 1000)), this.dodgeDir.y * (d.distance / (d.durationMs / 1000)))
      return
    }
    const canDodge = now - this.timers.dodgeStartMs > TUNING.player.dodge.durationMs + TUNING.player.dodge.cooldownMs
    if (canDodge && this.buffer.consume('dodge', now)) {
      this.timers.dodgeStartMs = now
      this.dodgeDir.copy(input.lengthSq() > 0 ? input : this.facing)
      this.scene.events.emit('player:dodge', this)
      return
    }
    if (now >= this.swingUntil && this.buffer.consume('attack', now)) {
      const { step, damage } = nextCombo(this.combo, now - this.lastSwingMs)
      this.combo = step
      this.lastSwingMs = now
      const w = this.weapon()
      this.swingUntil = now + w.swingMs
      this.onAttack.emit('swing', new Phaser.Math.Vector2(this.x, this.y), this.facing.clone(), w.damage(damage), w)
    }
    // Gear skill (e.g. Rattan Ward block) is wired in Task 13/21; until then it is a buffered no-op.
    if (this.buffer.consume('skill', now)) this.onAttack.emit('skill', this.facing.clone())
    const slow = now < this.swingUntil ? 0.35 : 1
    this.body.setVelocity(input.x * TUNING.player.speed * slow, input.y * TUNING.player.speed * slow)
    this.setAlpha(this.invulnerable ? 0.5 + 0.5 * Math.sin(now / 40) : 1)
  }

  hurt(halfHearts: number, now: number): boolean {
    if (isInvulnerable(this.timers, now)) return false
    this.timers.hurtAtMs = now
    this.hearts = Math.max(0, this.hearts - halfHearts)
    return true
  }
}
