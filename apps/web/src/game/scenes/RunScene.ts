import Phaser from 'phaser'
import type { Enemy } from '../entities/Enemy'
import { Player } from '../entities/Player'
import { gameEvents } from '../events'
import { RentalMeter } from '../hud/RentalMeter'
import { chainTargets, stormSpearHit } from '../logic/gear-effects'
import { buildRun, type RunPlan } from '../logic/run-builder'
import { createPauseController } from '../pause'
import { rentalState } from '../rental-state'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { TUNING } from '../tuning'
import { ROOM_ENTRY, RoomController } from './RoomController'

type Weapon = { id: string; range: number; swingMs: number }
type Projectile = { sprite: Phaser.Physics.Arcade.Sprite; damage: number; bornMs: number }
export type RunOutcome = { result: 'victory' | 'death' | 'quit'; floor: string; room: number }

/** A full run: 3 seeded floors of rooms, waves of telegraphing enemies, hearts, rental meter. */
export class RunScene extends Phaser.Scene {
  private player!: Player
  private plan!: RunPlan
  private room?: RoomController
  private colliders: Phaser.Physics.Arcade.Collider[] = []
  private floor = 0
  private roomIndex = 0
  private meter!: RentalMeter
  private activeMs = 0
  private spearCount = 0
  private projectiles: Projectile[] = []
  private pickups: { sprite: Phaser.GameObjects.Sprite; halfHearts: number }[] = []
  private hearts: Phaser.GameObjects.Image[] = []
  private label!: Phaser.GameObjects.Text
  private ended = false
  private pause = createPauseController((e) => this.onPauseEvent(e))
  private overlay?: Phaser.GameObjects.Container
  constructor() { super('Run') }

  create() {
    this.pause = createPauseController((e) => this.onPauseEvent(e))
    Object.assign(this, { activeMs: 0, spearCount: 0, floor: 0, roomIndex: 0, projectiles: [], pickups: [], hearts: [], colliders: [], ended: false })
    // A restarted scene must not touch the previous run's room: its layer died with the old scene.
    this.room = undefined
    this.events.once('shutdown', () => { this.room?.destroy(); this.room = undefined })
    this.plan = buildRun(Date.now() >>> 0)
    this.physics.world.setBounds(0, 0, GAME_WIDTH, 176)
    this.player = new Player(this, ROOM_ENTRY.x, ROOM_ENTRY.y)
    this.player.setDepth(5)
    this.meter = new RentalMeter(this)
    for (let i = 0; i < TUNING.player.hearts; i++) this.hearts.push(this.add.image(8 + i * 9, 8, 'heart-hud', 0).setDepth(100))
    this.label = this.add.text(GAME_WIDTH - 4, 3, '', { fontFamily: 'monospace', fontSize: '8px', color: '#F2E9D8' }).setOrigin(1, 0).setDepth(100)
    this.player.onAttack.on('swing', (origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number, w: Weapon) => this.swing(origin, facing, damage, w))
    this.enterRoom()

    const kb = this.input.keyboard!
    kb.on('keydown-ESC', () => !this.ended && this.pause.toggle())
    kb.on('keydown-P', () => !this.ended && this.pause.toggle())
    kb.on('keydown-Q', () => this.pause.paused && this.pause.quit())
    // Auto-pause only when the tab is hidden (not on window blur): the split-screen demo clicks the owner window mid-run.
    const onHidden = () => { if (document.hidden) this.pause.onHidden() }
    document.addEventListener('visibilitychange', onHidden)
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHidden))
    gameEvents.emit('run:start')
  }

  private get playerPos() { return new Phaser.Math.Vector2(this.player.x, this.player.y) }

  private enterRoom() {
    const floor = this.plan.floors[this.floor]
    this.room?.destroy()
    for (const c of this.colliders) c.destroy()
    this.colliders = []
    for (const p of this.projectiles) p.sprite.destroy()
    for (const p of this.pickups) p.sprite.destroy()
    this.projectiles = []
    this.pickups = []
    const room = new RoomController(this, floor.rooms[this.roomIndex], floor.name, this.plan.seed + this.floor * 100 + this.roomIndex)
    this.room = room
    this.colliders.push(this.physics.add.collider(this.player, room.layer))
    this.player.setPosition(ROOM_ENTRY.x, ROOM_ENTRY.y)
    this.label.setText(`${floor.name} ${this.roomIndex + 1}/${floor.rooms.length}`)
    this.cameras.main.fadeIn(250)
    if (this.roomIndex === 0) this.banner(`Floor ${this.floor + 1}: ${floor.name}`)
    this.room!.spawnWave(this.playerPos)
  }

  private banner(text: string) {
    const t = this.add.text(GAME_WIDTH / 2, 60, text, { fontFamily: 'monospace', fontSize: '12px', color: '#F2C14E' }).setOrigin(0.5).setDepth(150)
    this.tweens.add({ targets: t, alpha: 0, delay: 1200, duration: 600, onComplete: () => t.destroy() })
  }

  private nextRoom() {
    const floor = this.plan.floors[this.floor]
    if (this.roomIndex + 1 < floor.rooms.length) this.roomIndex++
    else if (this.floor + 1 < this.plan.floors.length) { this.floor++; this.roomIndex = 0 }
    else return this.endRun('victory') // the Vault Warden boss room plugs in here (Task 19)
    this.enterRoom()
  }

  private swing(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number, w: Weapon) {
    const fx = w.id === 'storm-spear' ? 'spear-thrust' : damage === 2 ? 'vault-lunge' : 'vault-slash'
    const s = this.add.sprite(origin.x + facing.x * w.range * 0.6, origin.y + facing.y * w.range * 0.6, 'weapon-fx').play(`weapon-fx:${fx}`).setRotation(Math.atan2(facing.y, facing.x)).setDepth(6)
    s.once('animationcomplete', () => s.destroy())
    const hits = this.room!.enemies.filter((e) => e.active && this.inArc(origin, facing, e, w.range))
    let landed = false
    for (const e of hits) landed = this.damageEnemy(e, damage, origin) || landed
    if (landed && w.id === 'storm-spear') {
      const r = stormSpearHit(this.spearCount, rentalState.active)
      this.spearCount = r.count
      if (r.chain) this.chain(hits[0], origin)
    }
  }

  /** Returns true when the hit landed (not blocked). */
  private damageEnemy(e: Enemy, damage: number, from: Phaser.Math.Vector2): boolean {
    const r = e.hit(damage, from, this.time.now)
    if (r === 'blocked') {
      this.add.sprite(e.x - (e.x - from.x) * 0.3, e.y - (e.y - from.y) * 0.3, 'particles').play('particles:spark').once('animationcomplete', function (this: Phaser.GameObjects.Sprite) { this.destroy() })
      return false
    }
    if (r === 'killed') {
      const soul = this.add.sprite(e.x, e.y, 'particles').play('particles:soul-wisp')
      soul.once('animationcomplete', () => soul.destroy())
      e.destroy()
      this.cameras.main.shake(70, 0.004)
    }
    return true
  }

  private inArc(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, e: Enemy, range: number) {
    const to = new Phaser.Math.Vector2(e.x - origin.x, e.y - origin.y)
    if (to.length() > range + 8) return false
    if (to.length() < 8) return true
    return Phaser.Math.RadToDeg(Math.acos(Phaser.Math.Clamp(to.normalize().dot(facing), -1, 1))) <= TUNING.player.vaultBlade.arcDeg / 2
  }

  private chain(struck: Enemy, origin: Phaser.Math.Vector2) {
    const s = TUNING.gear.stormSpear
    const live = this.room!.enemies.filter((e) => e.active)
    const targets = chainTargets(struck.id, [struck, ...live.filter((e) => e !== struck)].map((e) => ({ id: e.id, pos: { x: e.x, y: e.y } })), s.chainTargets, s.chainRadius)
    let from = { x: struck.x, y: struck.y }
    for (const id of targets) {
      const to = live.find((e) => e.id === id)
      if (!to) continue
      const bolt = this.add.line(0, 0, from.x, from.y, to.x, to.y, 0x8fd3ff).setOrigin(0).setLineWidth(1).setDepth(7)
      this.tweens.add({ targets: bolt, alpha: 0, duration: 200, onComplete: () => bolt.destroy() })
      from = { x: to.x, y: to.y }
      this.damageEnemy(to, s.chainDamage, origin)
    }
    this.cameras.main.shake(80, 0.004)
  }

  private hurtPlayer(halfHearts: number) {
    if (!this.player.hurt(halfHearts, this.time.now)) return
    this.cameras.main.shake(100, 0.006)
    if (this.player.hearts <= 0) this.endRun('death')
  }

  private fire(e: Enemy, dir: Phaser.Math.Vector2) {
    const sprite = this.physics.add.sprite(e.x, e.y, 'projectiles').play('projectiles:wisp-orb').setDepth(4)
    sprite.body!.setCircle(3, 1, 1)
    sprite.setVelocity(dir.x * 70, dir.y * 70)
    const p = { sprite, damage: e.damage, bornMs: this.time.now }
    this.colliders.push(this.physics.add.collider(sprite, this.room!.layer, () => sprite.destroy()))
    this.projectiles.push(p)
  }

  private updateCombat(now: number) {
    const pos = this.playerPos
    for (const e of this.room!.enemies) {
      if (!e.active) continue
      const ev = e.tick(now, pos)
      if (ev.fire) this.fire(e, ev.fire)
      if (ev.slam) {
        this.cameras.main.shake(90, 0.005)
        if (Phaser.Math.Distance.Between(e.x, e.y, pos.x, pos.y) <= 24) this.hurtPlayer(e.damage)
      }
      if (e.contact(pos)) this.hurtPlayer(e.damage)
    }
    this.projectiles = this.projectiles.filter((p) => {
      if (!p.sprite.active || now - p.bornMs > 4_000) { p.sprite.destroy(); return false }
      if (Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, pos.x, pos.y) < 7 && !this.player.invulnerable) {
        this.hurtPlayer(p.damage)
        p.sprite.destroy()
        return false
      }
      return true
    })
    this.pickups = this.pickups.filter((h) => {
      if (Phaser.Math.Distance.Between(h.sprite.x, h.sprite.y, pos.x, pos.y) > 10) return true
      this.player.hearts = Math.min(TUNING.player.hearts * 2, this.player.hearts + h.halfHearts)
      h.sprite.destroy()
      return false
    })
    const step = this.room!.progress(pos)
    if (step === 'cleared') {
      gameEvents.emit('room:cleared')
      if (this.room!.plan.heart !== 'none') {
        const half = this.room!.plan.heart === 'half'
        this.pickups.push({ sprite: this.add.sprite(160, 88, 'heart', half ? 'half' : 'full').setDepth(3), halfHearts: half ? 1 : 2 })
      }
    }
    if (this.room!.cleared && this.player.x > GAME_WIDTH - 12) this.nextRoom()
  }

  private updateHearts() {
    this.hearts.forEach((h, i) => h.setFrame(this.player.hearts >= (i + 1) * 2 ? 0 : this.player.hearts === i * 2 + 1 ? 1 : 2))
  }

  private endRun(result: RunOutcome['result']) {
    if (this.ended) return
    this.ended = true
    const outcome: RunOutcome = { result, floor: this.plan.floors[this.floor].name, room: this.roomIndex + 1 }
    this.registry.set('outcome', outcome)
    this.physics.pause()
    this.cameras.main.fadeOut(result === 'death' ? 700 : 400)
    this.cameras.main.once('camerafadeoutcomplete', () => { gameEvents.emit('run:end', outcome); this.scene.start('Summary') })
  }

  private onPauseEvent(e: 'pause' | 'resume' | 'run:end') {
    if (e === 'run:end') { this.overlay?.destroy(); this.endRun('quit'); return }
    gameEvents.emit(e)
    if (e === 'pause') {
      this.physics.pause()
      this.tweens.pauseAll()
      this.anims.pauseAll()
      this.overlay = this.add.container(0, 0, [
        this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x14121a, 0.8),
        this.add.text(GAME_WIDTH / 2, 70, 'PAUSED', { fontFamily: 'monospace', fontSize: '16px', color: '#F2E9D8' }).setOrigin(0.5),
        this.add.text(GAME_WIDTH / 2, 100, 'Esc/P: resume    Q: quit run', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' }).setOrigin(0.5),
      ]).setDepth(200)
    } else {
      this.overlay?.destroy()
      this.overlay = undefined
      this.physics.resume()
      this.tweens.resumeAll()
      this.anims.resumeAll()
    }
  }

  update(time: number, delta: number) {
    const playing = !this.pause.paused && !this.ended
    // The rental runtime counts only active play (it clamps big deltas itself).
    gameEvents.emit('frame', delta, playing)
    if (!playing) return
    this.activeMs += Math.min(delta, TUNING.rental.maxDeltaMs)
    this.player.update(time)
    this.updateCombat(time)
    this.updateHearts()
    this.meter.update(this.activeMs, time)
  }
}
