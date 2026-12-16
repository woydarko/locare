import Phaser from 'phaser'
import { sfx } from '../audio/sound'
import { gameEvents } from '../events'
import { shake } from '../fx/effects'
import { BossScheduler, bossPhase, type BossAttack } from '../logic/boss'
import { TUNING } from '../tuning'

const SWEEP_RADIUS = 46
const SWEEP_HALF_ARC = Phaser.Math.DegToRad(70)
export type WardenEvents = { ring?: boolean; summon?: number; hurt?: number }

/** Vault Warden boss: BossScheduler decides what and when; this class telegraphs and resolves each attack. */
export class VaultWarden extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body
  readonly maxHp = TUNING.boss.hp
  hp: number = TUNING.boss.hp
  private scheduler: BossScheduler
  private attack: BossAttack | null = null
  private resolved = false
  private facing = new Phaser.Math.Vector2(-1, 0)
  private marker?: Phaser.GameObjects.GameObject
  private phase: 1 | 2 | 3 = 1

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'vault-warden')
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setDepth(4)
    this.body.setSize(20, 22).setOffset(6, 8).setCollideWorldBounds(true)
    this.play('vault-warden:march')
    this.scheduler = new BossScheduler(scene.time.now)
    sfx(scene, 'warden-roar')
  }

  tick(now: number, player: Phaser.Math.Vector2): WardenEvents {
    const out: WardenEvents = {}
    const phase = bossPhase(this.hp, this.maxHp)
    if (phase !== this.phase) {
      this.phase = phase
      this.scheduler.phase = phase
      shake(this.scene, 'boss')
      sfx(this.scene, 'warden-roar')
      if (phase === 3) { this.setTint(0xff8f7a); gameEvents.emit('boss:phase3') } // armor cracks + music layer
    }
    const a = this.attack
    if (a && now >= a.startMs + a.windUpMs + a.activeMs) this.finishAttack()
    if (!this.attack) {
      const next = this.scheduler.next(now)
      if (!next) {
        this.facing.set(player.x - this.x, player.y - this.y).normalize()
        this.body.setVelocity(this.facing.x * 22, this.facing.y * 22)
        this.setFlipX(this.facing.x < 0)
        return out
      }
      this.startAttack(next, player)
    }
    const at = this.attack!
    if (now < at.startMs + at.windUpMs) { this.body.setVelocity(0, 0); return out }
    // Active part of the attack.
    if (!this.resolved) {
      this.resolved = true
      this.marker?.destroy()
      this.marker = undefined
      this.play('vault-warden:slam')
      sfx(this.scene, 'warden-slam')
      if (at.kind === 'ring') out.ring = true
      if (at.kind === 'summon') out.summon = at.spawn
      if (at.kind === 'sweep') {
        shake(this.scene, 'hurt')
        const to = new Phaser.Math.Vector2(player.x - this.x, player.y - this.y)
        if (to.length() <= SWEEP_RADIUS && Math.abs(Phaser.Math.Angle.Wrap(to.angle() - this.facing.angle())) <= SWEEP_HALF_ARC) out.hurt = 2
      }
      if (at.kind === 'charge') this.body.setVelocity(this.facing.x * 210, this.facing.y * 210)
    }
    if (at.kind === 'charge' && Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) < 18) out.hurt = 2
    return out
  }

  /** The attack being announced right now and its locked direction; the light system shines on it. */
  get warning(): { kind: BossAttack['kind']; x: number; y: number } | null {
    return this.attack && !this.resolved ? { kind: this.attack.kind, x: this.facing.x, y: this.facing.y } : null
  }

  private startAttack(a: BossAttack, player: Phaser.Math.Vector2) {
    this.attack = a
    this.resolved = false
    this.facing.set(player.x - this.x, player.y - this.y).normalize() // locked for the whole attack
    this.body.setVelocity(0, 0)
    this.play('vault-warden:telegraph')
    sfx(this.scene, 'telegraph')
    if (a.kind === 'sweep') {
      const g = this.scene.add.graphics().setDepth(-1)
      g.fillStyle(0xd94a4a, 0.35).slice(this.x, this.y, SWEEP_RADIUS, this.facing.angle() - SWEEP_HALF_ARC, this.facing.angle() + SWEEP_HALF_ARC).fillPath()
      this.marker = g
    } else if (a.kind === 'charge') {
      this.marker = this.scene.add.sprite(this.x + this.facing.x * 60, this.y + this.facing.y * 60, 'telegraphs').play('telegraphs:dash-line').setRotation(this.facing.angle()).setScale(7.5, 1.5).setAlpha(0.85).setDepth(-1)
    } else {
      this.marker = this.scene.add.sprite(this.x, this.y, 'telegraphs').play('telegraphs:aoe-ring-48').setDepth(-1)
    }
  }

  private finishAttack() {
    this.attack = null
    this.marker?.destroy()
    this.marker = undefined
    this.body.setVelocity(0, 0)
    this.play('vault-warden:march', true)
  }

  hit(damage: number): 'hit' | 'killed' {
    this.hp = Math.max(0, this.hp - damage)
    if (this.hp === 0) sfx(this.scene, 'warden-death')
    this.setTintMode(Phaser.TintModes.FILL).setTint(0xffffff)
    this.scene.time.delayedCall(TUNING.juice.flashMs, () => this.active && this.setTintMode(Phaser.TintModes.MULTIPLY).setTint(this.phase === 3 ? 0xff8f7a : 0xffffff))
    return this.hp <= 0 ? 'killed' : 'hit'
  }

  destroy(fromScene?: boolean) {
    this.marker?.destroy()
    super.destroy(fromScene)
  }
}
