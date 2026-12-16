import Phaser from 'phaser'
import { ENEMY_STATS, desiredVelocity, enemyStep, frontalBlock, spawnEnemy, type EnemyKind, type EnemyState } from '../logic/enemy-ai'
import { sfx, type SfxKey } from '../audio/sound'
import { rentalState } from '../rental-state'
import { TUNING } from '../tuning'

const TEXTURE: Record<EnemyKind, string> = { mossCrawler: 'moss-crawler', lanternWisp: 'lantern-wisp', rustHound: 'rust-hound', shieldGolem: 'shield-golem', emberBat: 'ember-bat' }
const MOVE: Record<EnemyKind, string> = { mossCrawler: 'walk', lanternWisp: 'float', rustHound: 'strafe', shieldGolem: 'march', emberBat: 'float' }
const ATTACK: Record<EnemyKind, string> = { mossCrawler: 'lunge', lanternWisp: 'cast', rustHound: 'dash', shieldGolem: 'slam', emberBat: 'cast' }
const VOICE: Record<EnemyKind, { on: 'telegraph' | 'attack'; key: SfxKey }> = { mossCrawler: { on: 'telegraph', key: 'crawler-skitter' }, lanternWisp: { on: 'attack', key: 'wisp-cast' }, rustHound: { on: 'telegraph', key: 'hound-growl' }, shieldGolem: { on: 'attack', key: 'golem-slam' }, emberBat: { on: 'telegraph', key: 'bat-flap' } }
let nextId = 0

export type EnemyEvents = { fire?: Phaser.Math.Vector2; slam?: boolean }

/** One enemy: pure AI in logic/enemy-ai.ts, this class only renders it and applies physics. */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body
  readonly id = `enemy-${nextId++}`
  ai: EnemyState
  hp: number
  facing = new Phaser.Math.Vector2(1, 0)
  private knockUntil = 0
  private marker?: Phaser.GameObjects.Sprite
  private struck = false
  private sheet: string
  /** Without its own sheet the Ember Bat borrows the wisp's: small and ember-tinted. */
  private borrowed: boolean

  constructor(scene: Phaser.Scene, readonly kind: EnemyKind, x: number, y: number) {
    const borrowed = kind === 'emberBat' && !scene.anims.exists('ember-bat:float')
    const sheet = borrowed ? 'lantern-wisp' : TEXTURE[kind]
    super(scene, x, y, sheet)
    this.sheet = sheet
    this.borrowed = borrowed
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.body.setSize(10, 10).setCollideWorldBounds(true)
    this.hp = ENEMY_STATS[kind].hp
    this.ai = spawnEnemy(kind, { x, y }, scene.time.now)
    this.play(`${sheet}:${MOVE[kind]}`)
    if (borrowed) this.setScale(0.7).setTint(0xff8a3d)
    this.setAlpha(0)
    scene.tweens.add({ targets: this, alpha: 1, duration: 400 }) // spawn fade during the AI's spawn grace
  }

  /** Advances AI one frame. Returns what the scene must spawn or resolve (projectile, slam). */
  tick(now: number, player: Phaser.Math.Vector2): EnemyEvents {
    const prev = this.ai.mode
    const lantern = rentalState.active && rentalState.gearId === 'lantern-of-echoes'
    this.ai = enemyStep({ ...this.ai, pos: { x: this.x, y: this.y } }, { playerPos: player, nowMs: now, lantern })
    const out: EnemyEvents = {}
    const tex = this.sheet
    if (this.ai.mode !== prev) {
      this.marker?.destroy()
      this.marker = undefined
      if (this.ai.mode === VOICE[this.kind].on) sfx(this.scene, VOICE[this.kind].key)
      if (this.ai.mode === 'telegraph') this.telegraph()
      else if (this.ai.mode === 'attack') {
        this.play(`${tex}:${ATTACK[this.kind]}`)
        this.struck = false
        if (this.kind === 'lanternWisp') out.fire = new Phaser.Math.Vector2(this.ai.attackDir.x, this.ai.attackDir.y)
        if (this.kind === 'shieldGolem') out.slam = true
      } else if (this.ai.mode !== 'recover') this.play(`${tex}:${MOVE[this.kind]}`, true)
      if (this.ai.mode !== 'telegraph') this.restoreTint()
    }
    if (this.kind === 'shieldGolem' && (this.ai.mode === 'chase' || this.ai.mode === 'idle')) {
      // Turns slowly so the player can circle behind it.
      const want = new Phaser.Math.Vector2(player.x - this.x, player.y - this.y).normalize()
      this.facing.lerp(want, 0.03).normalize()
    } else if (this.ai.mode === 'chase' || this.ai.mode === 'keepDistance') this.facing.set(player.x - this.x, player.y - this.y).normalize()
    if (this.ai.mode === 'telegraph' && this.kind === 'mossCrawler') this.x += Math.sin(now / 20) * 0.4
    if (now >= this.knockUntil) {
      const v = desiredVelocity(this.ai, player)
      this.body.setVelocity(v.x, v.y)
    }
    this.setFlipX(this.facing.x < 0)
    return out
  }

  /** True once per attack when the attack connects with a player at `p`. */
  contact(p: Phaser.Math.Vector2): boolean {
    if (this.ai.mode !== 'attack' || this.struck || this.kind === 'lanternWisp' || this.kind === 'shieldGolem') return false
    if (Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y) > 12) return false
    this.struck = true
    return true
  }

  get damage() { return ENEMY_STATS[this.kind].damage }

  hit(damage: number, from: Phaser.Math.Vector2, now: number): 'blocked' | 'hit' | 'killed' {
    const toAttacker = { x: from.x - this.x, y: from.y - this.y }
    if (this.kind === 'shieldGolem' && this.ai.mode !== 'recover' && frontalBlock(this.facing, toAttacker)) return 'blocked'
    this.hp -= damage
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)
    this.scene.time.delayedCall(TUNING.juice.flashMs, () => this.active && this.restoreTint())
    const away = new Phaser.Math.Vector2(-toAttacker.x, -toAttacker.y).normalize().scale(TUNING.juice.knockback / 0.1)
    if (this.kind !== 'shieldGolem') { this.body.setVelocity(away.x, away.y); this.knockUntil = now + 100 }
    return this.hp <= 0 ? 'killed' : 'hit'
  }

  private telegraph() {
    const tex = this.sheet
    this.play(`${tex}:telegraph`)
    sfx(this.scene, 'telegraph', 0.4)
    if (this.kind === 'lanternWisp') this.setTint(0xfff2a8)
    if (this.borrowed) this.setTint(0xfff0c0) // wing flash before the dive
    if (this.kind === 'rustHound') {
      const a = Math.atan2(this.ai.attackDir.y, this.ai.attackDir.x)
      this.marker = this.scene.add.sprite(this.x + this.ai.attackDir.x * 32, this.y + this.ai.attackDir.y * 32, 'telegraphs').play('telegraphs:dash-line').setRotation(a).setScale(4, 1).setAlpha(0.8).setDepth(-1)
    }
    if (this.kind === 'shieldGolem') this.marker = this.scene.add.sprite(this.x, this.y, 'telegraphs').play('telegraphs:aoe-ring-48').setDepth(-1)
  }

  private restoreTint() {
    this.clearTint().setTintMode(Phaser.TintModes.MULTIPLY)
    if (this.borrowed) this.setTint(0xff8a3d)
    return this
  }

  destroy(fromScene?: boolean) {
    this.marker?.destroy()
    super.destroy(fromScene)
  }
}
