import Phaser from 'phaser'
import type { Enemy } from '../entities/Enemy'
import { Player } from '../entities/Player'
import { VaultWarden } from '../entities/VaultWarden'
import { gameEvents } from '../events'
import { getSettings } from '../../settings'
import { playMusic, sfx, stopMusic } from '../audio/sound'
import { damageNumber, puff, shake } from '../fx/effects'
import { HIT_STOP_MS } from '../fx/juice'
import { RentalMeter } from '../hud/RentalMeter'
import { chainTargets, reflects, stormSpearHit } from '../logic/gear-effects'
import { firstPad, readPad } from '../logic/gamepad'
import { buildRun, type RunPlan } from '../logic/run-builder'
import { createPauseController } from '../pause'
import { rentalState } from '../rental-state'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { TUNING } from '../tuning'
import { ROOM_ENTRY, RoomController } from './RoomController'

type Weapon = { id: string; range: number; swingMs: number }
type Projectile = { sprite: Phaser.Physics.Arcade.Sprite; damage: number; bornMs: number; reflected?: boolean }
type TrailSpot = { sprite: Phaser.GameObjects.Sprite; untilMs: number; nextTickMs: number }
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
  private boss?: VaultWarden
  private frozenUntil = 0
  private trail: TrailSpot[] = []
  private echo?: Phaser.GameObjects.Text
  private padPause = false
  private padQuit = false
  private prompts: Record<'move' | 'attack' | 'dodge', Phaser.GameObjects.Container> | null = null
  private bossBar?: Phaser.GameObjects.Rectangle
  private pause = createPauseController((e) => this.onPauseEvent(e))
  private overlay?: Phaser.GameObjects.Container
  constructor() { super('Run') }

  create() {
    this.pause = createPauseController((e) => this.onPauseEvent(e))
    Object.assign(this, { activeMs: 0, spearCount: 0, floor: 0, roomIndex: 0, projectiles: [], pickups: [], hearts: [], colliders: [], ended: false, boss: undefined, bossBar: undefined, frozenUntil: 0, prompts: null, trail: [] })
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
    const onDodge = () => {
      sfx(this, 'dodge')
      puff(this, this.player.x, this.player.y + 4, 'dust')
      this.usedPrompt('dodge')
      // Ember Keris: the roll leaves a fire trail (a few spots along the path).
      if (rentalState.active && rentalState.gearId === 'ember-keris') for (let i = 0; i < 3; i++) this.time.delayedCall(i * 100, () => this.dropFire())
    }
    // Scene events survive a restart: remove the handler or every new run stacks another one.
    this.events.on('player:dodge', onDodge)
    this.events.once('shutdown', () => this.events.off('player:dodge', onDodge))
    const onPhase3 = () => playMusic(this, 'music-boss-phase3', true)
    gameEvents.on('boss:phase3', onPhase3)
    this.events.once('shutdown', () => { gameEvents.off('boss:phase3', onPhase3); stopMusic() })
    playMusic(this, 'music-dungeon')
    this.enterRoom()
    this.showPrompts()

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

  private enterRoom(bossHall = false) {
    const floor = this.plan.floors[this.floor]
    this.room?.destroy()
    for (const c of this.colliders) c.destroy()
    this.colliders = []
    for (const p of this.projectiles) p.sprite.destroy()
    for (const p of this.pickups) p.sprite.destroy()
    for (const t of this.trail) t.sprite.destroy()
    this.echo?.destroy()
    this.trail = []
    this.projectiles = []
    this.pickups = []
    const plan = bossHall ? { template: 0, waves: [], heart: 'none' as const } : floor.rooms[this.roomIndex]
    const room = new RoomController(this, plan, floor.name, this.plan.seed + this.floor * 100 + this.roomIndex)
    this.room = room
    this.colliders.push(this.physics.add.collider(this.player, room.layer))
    this.player.setPosition(ROOM_ENTRY.x, ROOM_ENTRY.y)
    this.label.setText(bossHall ? 'Vault Warden' : `${floor.name} ${this.roomIndex + 1}/${floor.rooms.length}`)
    this.cameras.main.fadeIn(250)
    if (this.floor + this.roomIndex > 0 || bossHall) sfx(this, 'door-lock', 0.7)
    if (bossHall) return
    if (this.roomIndex === 0) this.banner(`Floor ${this.floor + 1}: ${floor.name}`)
    this.room!.spawnWave(this.playerPos)
  }

  private enterBossRoom() {
    this.enterRoom(true)
    this.boss = new VaultWarden(this, 240, 88)
    this.colliders.push(this.physics.add.collider(this.boss, this.room!.layer))
    this.add.rectangle(GAME_WIDTH / 2, 172, 122, 6, 0x0b0a0f).setDepth(100)
    this.bossBar = this.add.rectangle(GAME_WIDTH / 2 - 60, 172, 120, 4, 0xd94a4a).setOrigin(0, 0.5).setDepth(101)
    this.banner('The Vault Warden')
    playMusic(this, 'music-boss')
  }

  private updateBoss(now: number, pos: Phaser.Math.Vector2) {
    const b = this.boss
    if (!b?.active) return
    const ev = b.tick(now, pos)
    if (ev.hurt) this.hurtPlayer(ev.hurt)
    if (ev.summon) for (let i = 0; i < ev.summon; i++) this.room!.addEnemy('mossCrawler', b.x + (i ? 24 : -24), b.y + 20)
    if (ev.ring) {
      for (let i = 0; i < TUNING.boss.ringProjectiles; i++) {
        const a = (i / TUNING.boss.ringProjectiles) * Math.PI * 2
        this.spawnProjectile(b.x, b.y, new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), 55, 1, 'warden-orb')
      }
    }
    this.bossBar?.setSize((120 * b.hp) / b.maxHp, 4)
  }

  /** Room-1 key prompts (F-03): each disappears once used, unless the player asked to always show them. */
  private showPrompts() {
    const row = (x: number, keys: string[], label: string) => this.add.container(x, 160, [
      ...keys.map((k, i) => this.add.image(i * 17, 0, 'keycaps', `${k}-up`)),
      this.add.text(keys.length * 17 - 6, 0, label, { fontFamily: 'monospace', fontSize: '8px', color: '#F2E9D8' }).setOrigin(0, 0.5),
    ]).setDepth(90)
    this.prompts = { move: row(28, ['w', 'a', 's', 'd'], 'move'), attack: row(150, ['j'], 'attack'), dodge: row(228, ['k'], 'dodge') }
  }

  private usedPrompt(which: 'move' | 'attack' | 'dodge') {
    const p = this.prompts?.[which]
    if (!p?.visible || getSettings().alwaysShowPrompts) return
    this.tweens.add({ targets: p, alpha: 0, duration: 400, onComplete: () => p.setVisible(false) })
  }

  private dropFire() {
    const k = TUNING.gear.emberKeris
    const sprite = this.add.sprite(this.player.x, this.player.y + 2, 'weapon-fx').play({ key: 'weapon-fx:fire-trail', repeat: -1 }).setDepth(1)
    this.trail.push({ sprite, untilMs: this.time.now + k.trailMs, nextTickMs: this.time.now + k.trailTickMs })
  }

  private updateTrail(now: number) {
    this.trail = this.trail.filter((t) => {
      if (now >= t.untilMs) { t.sprite.destroy(); return false }
      if (now >= t.nextTickMs) {
        t.nextTickMs += TUNING.gear.emberKeris.trailTickMs
        for (const e of this.room!.enemies) if (e.active && Phaser.Math.Distance.Between(e.x, e.y, t.sprite.x, t.sprite.y) < 12) this.damageEnemy(e, TUNING.gear.emberKeris.damage, new Phaser.Math.Vector2(t.sprite.x, t.sprite.y))
      }
      return true
    })
  }

  /** Lantern of Echoes: after a clear, the east door shows how many enemies wait in the next room. */
  private echoNextRoom() {
    if (!(rentalState.active && rentalState.gearId === 'lantern-of-echoes')) return
    const floor = this.plan.floors[this.floor]
    const next = floor.rooms[this.roomIndex + 1] ?? this.plan.floors[this.floor + 1]?.rooms[0]
    const text = next ? `${next.waves.flat().length} ahead` : 'boss ahead'
    this.echo = this.add.text(GAME_WIDTH - 20, 72, text, { fontFamily: 'monospace', fontSize: '8px', color: '#F2C14E' }).setOrigin(1, 0.5).setDepth(90)
  }

  private hitStop(ms: number) {
    this.frozenUntil = Math.max(this.frozenUntil, this.time.now + ms)
    this.physics.pause()
  }

  private banner(text: string) {
    const t = this.add.text(GAME_WIDTH / 2, 60, text, { fontFamily: 'monospace', fontSize: '12px', color: '#F2C14E' }).setOrigin(0.5).setDepth(150)
    this.tweens.add({ targets: t, alpha: 0, delay: 1200, duration: 600, onComplete: () => t.destroy() })
  }

  private nextRoom() {
    const floor = this.plan.floors[this.floor]
    if (this.roomIndex + 1 < floor.rooms.length) this.roomIndex++
    else if (this.floor + 1 < this.plan.floors.length) { this.floor++; this.roomIndex = 0 }
    else if (!this.boss) return this.enterBossRoom()
    this.enterRoom()
  }

  private swing(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number, w: Weapon) {
    sfx(this, 'swing')
    this.usedPrompt('attack')
    const fx = w.id === 'storm-spear' ? 'spear-thrust' : w.id === 'ember-keris' ? 'keris-stab' : damage === 2 ? 'vault-lunge' : 'vault-slash'
    const s = this.add.sprite(origin.x + facing.x * w.range * 0.6, origin.y + facing.y * w.range * 0.6, 'weapon-fx').play(`weapon-fx:${fx}`).setRotation(Math.atan2(facing.y, facing.x)).setDepth(6)
    s.once('animationcomplete', () => s.destroy())
    const hits = this.room!.enemies.filter((e) => e.active && this.inArc(origin, facing, e, w.range))
    let landed = false
    for (const e of hits) landed = this.damageEnemy(e, damage, origin) || landed
    if (this.boss?.active && this.inArc(origin, facing, this.boss, w.range + 10)) {
      landed = true
      sfx(this, 'hit')
      damageNumber(this, this.boss.x, this.boss.y - 10, damage)
      if (this.boss.hit(damage) === 'killed') this.bossDefeated()
      else this.hitStop(HIT_STOP_MS.hit)
    }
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
      puff(this, e.x - (e.x - from.x) * 0.3, e.y - (e.y - from.y) * 0.3, 'spark')
      sfx(this, 'reflect', 0.6)
      return false
    }
    puff(this, e.x, e.y, 'spark')
    damageNumber(this, e.x, e.y, damage)
    if (r === 'killed') {
      puff(this, e.x, e.y, 'soul-wisp')
      e.destroy()
      sfx(this, 'kill')
      shake(this, 'kill')
      this.hitStop(HIT_STOP_MS.kill)
    } else {
      sfx(this, 'hit')
      this.hitStop(HIT_STOP_MS.hit)
    }
    return true
  }

  private bossDefeated() {
    const b = this.boss!
    b.setActive(false) // further swings during the slow-mo must not re-trigger the victory
    b.body.setVelocity(0, 0)
    shake(this, 'boss')
    sfx(this, 'kill')
    for (const e of this.room!.enemies) e.destroy()
    this.time.timeScale = 0.4 // short victory slow-mo
    this.time.delayedCall(500, () => { this.time.timeScale = 1; b.destroy(); this.bossBar?.destroy(); this.endRun('victory') })
  }

  private inArc(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, e: { x: number; y: number }, range: number) {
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
    sfx(this, 'lightning')
    shake(this, 'kill')
  }

  private hurtPlayer(halfHearts: number) {
    if (!this.player.hurt(halfHearts, this.time.now)) return
    sfx(this, 'hurt')
    shake(this, 'hurt')
    if (getSettings().flashes) this.cameras.main.flash(80, 217, 74, 74)
    if (this.player.hearts <= 0) this.endRun('death')
  }

  private fire(e: Enemy, dir: Phaser.Math.Vector2) {
    this.spawnProjectile(e.x, e.y, dir, 70, e.damage, 'wisp-orb')
  }

  private spawnProjectile(x: number, y: number, dir: Phaser.Math.Vector2, speed: number, damage: number, anim: string) {
    const sprite = this.physics.add.sprite(x, y, 'projectiles').play(`projectiles:${anim}`).setDepth(4)
    sprite.body!.setCircle(3, 1, 1)
    sprite.setVelocity(dir.x * speed, dir.y * speed)
    const p = { sprite, damage, bornMs: this.time.now }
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
        shake(this, 'hurt')
        if (Phaser.Math.Distance.Between(e.x, e.y, pos.x, pos.y) <= 24) this.hurtPlayer(e.damage)
      }
      if (e.contact(pos)) this.hurtPlayer(e.damage)
    }
    this.projectiles = this.projectiles.filter((p) => {
      if (!p.sprite.active || now - p.bornMs > 4_000) { p.sprite.destroy(); return false }
      if (p.reflected) {
        const target = [...this.room!.enemies, ...(this.boss?.active ? [this.boss] : [])].find((e) => e.active && Phaser.Math.Distance.Between(e.x, e.y, p.sprite.x, p.sprite.y) < 10)
        if (!target) return true
        if (target === this.boss) { this.boss.hit(TUNING.gear.rattanWard.reflectDamage) === 'killed' ? this.bossDefeated() : sfx(this, 'hit') }
        else this.damageEnemy(target as Enemy, TUNING.gear.rattanWard.reflectDamage, new Phaser.Math.Vector2(p.sprite.x, p.sprite.y))
        p.sprite.destroy()
        return false
      }
      const v = p.sprite.body!.velocity
      if (this.player.blocking && Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, pos.x, pos.y) < 14 && reflects(this.player.facing, { x: v.x, y: v.y })) {
        p.reflected = true
        p.sprite.setVelocity(-v.x * 1.4, -v.y * 1.4).play('projectiles:reflected-orb')
        sfx(this, 'reflect')
        return true
      }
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
      sfx(this, 'pickup')
      h.sprite.destroy()
      return false
    })
    this.updateTrail(now)
    this.updateBoss(now, pos)
    if (this.boss) return // the boss hall ends with the boss, not with a door
    const step = this.room!.progress(pos)
    if (step === 'cleared') {
      gameEvents.emit('room:cleared')
      sfx(this, 'door-open')
      this.echoNextRoom()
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
    stopMusic()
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
        this.add.text(GAME_WIDTH / 2, 100, 'Esc/P/Start: resume    Q/Back: quit run', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' }).setOrigin(0.5),
      ]).setDepth(200)
    } else {
      this.overlay?.destroy()
      this.overlay = undefined
      if (this.time.now >= this.frozenUntil) this.physics.resume() // otherwise update() resumes it when the hit-stop ends
      this.tweens.resumeAll()
      this.anims.resumeAll()
    }
  }

  update(time: number, delta: number) {
    // Gamepad Start toggles pause; polled here because Player.update does not run while paused.
    const raw = firstPad()
    const held = raw ? readPad(raw).held : null
    const start = held?.pause ?? false
    if (start && !this.padPause && !this.ended) this.pause.toggle()
    this.padPause = start
    if (this.pause.paused && !this.ended) {
      if (held?.quit && !this.padQuit) this.pause.quit()
      this.player.syncPad()
    }
    this.padQuit = held?.quit ?? false
    const playing = !this.pause.paused && !this.ended
    // The rental runtime counts only active play (it clamps big deltas itself).
    gameEvents.emit('frame', delta, playing)
    if (!playing) return
    this.activeMs += Math.min(delta, TUNING.rental.maxDeltaMs)
    this.meter.update(this.activeMs, time)
    if (time < this.frozenUntil) return // hit-stop
    if (this.physics.world.isPaused) this.physics.resume()
    if (this.player.body.velocity.lengthSq() > 0) this.usedPrompt('move')
    this.player.update(time)
    this.updateCombat(time)
    this.updateHearts()
  }
}
