import Phaser from 'phaser'
import { Dummy } from '../entities/Dummy'
import { Player } from '../entities/Player'
import { gameEvents } from '../events'
import { RentalMeter } from '../hud/RentalMeter'
import { chainTargets, stormSpearHit } from '../logic/gear-effects'
import { createPauseController } from '../pause'
import { rentalState } from '../rental-state'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { TUNING } from '../tuning'

/** Greybox run: one room, the player and training dummies. Real rooms and enemies arrive in Tasks 17-19. */
export class RunScene extends Phaser.Scene {
  private player!: Player
  private dummies: Dummy[] = []
  private meter!: RentalMeter
  private activeMs = 0
  private spearCount = 0
  private cleared = false
  private pause = createPauseController((e) => this.onPauseEvent(e))
  private overlay?: Phaser.GameObjects.Container
  constructor() { super('Run') }

  create() {
    this.pause = createPauseController((e) => this.onPauseEvent(e))
    this.activeMs = 0
    this.spearCount = 0
    this.cleared = false
    this.physics.world.setBounds(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32)
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 32, GAME_HEIGHT - 32, 0x2e2a3a).setStrokeStyle(2, 0x3a3547)
    this.add.text(4, 2, 'WASD move  J attack  K/Space dodge  L skill  Esc/P pause', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' })
    this.player = new Player(this, 60, GAME_HEIGHT / 2)
    this.dummies = [[200, 70], [230, 95], [205, 120], [250, 60]].map(([x, y]) => new Dummy(this, x, y))
    this.meter = new RentalMeter(this)
    this.player.onAttack.on('swing', (origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number, w: { id: string; range: number; swingMs: number }) => this.swing(origin, facing, damage, w))

    const kb = this.input.keyboard!
    kb.on('keydown-ESC', () => this.pause.toggle())
    kb.on('keydown-P', () => this.pause.toggle())
    kb.on('keydown-Q', () => this.pause.paused && this.pause.quit())
    // Auto-pause only when the tab is hidden (not on window blur): the split-screen demo clicks the owner window mid-run.
    const onHidden = () => { if (document.hidden) this.pause.onHidden() }
    document.addEventListener('visibilitychange', onHidden)
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHidden))
    gameEvents.emit('run:start')
  }

  private swing(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number, w: { id: string; range: number; swingMs: number }) {
    const color = w.id === 'storm-spear' ? 0x8fd3ff : 0xf2e9d8
    const arc = this.add.rectangle(origin.x + facing.x * w.range * 0.6, origin.y + facing.y * w.range * 0.6, w.id === 'storm-spear' ? w.range : damage === 2 ? 20 : 14, w.id === 'storm-spear' ? 4 : 6, color)
    arc.setRotation(Math.atan2(facing.y, facing.x))
    this.tweens.add({ targets: arc, alpha: 0, duration: w.swingMs, onComplete: () => arc.destroy() })
    const hits = this.dummies.filter((d) => d.hp > 0 && this.inArc(origin, facing, d, w.range))
    for (const d of hits) d.hit(damage)
    if (hits.length && w.id === 'storm-spear') {
      const r = stormSpearHit(this.spearCount, rentalState.active)
      this.spearCount = r.count
      if (r.chain) this.chain(hits[0])
    }
    if (!this.cleared && this.dummies.every((d) => d.hp <= 0)) { this.cleared = true; gameEvents.emit('room:cleared') }
  }

  private inArc(origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, d: Dummy, range: number) {
    const to = new Phaser.Math.Vector2(d.x - origin.x, d.y - origin.y)
    if (to.length() > range + 6) return false
    return Phaser.Math.RadToDeg(Math.acos(Phaser.Math.Clamp(to.normalize().dot(facing), -1, 1))) <= TUNING.player.vaultBlade.arcDeg / 2
  }

  private chain(struck: Dummy) {
    const s = TUNING.gear.stormSpear
    const targets = chainTargets(struck.id, this.dummies.filter((d) => d.hp > 0 || d === struck).map((d) => ({ id: d.id, pos: { x: d.x, y: d.y } })), s.chainTargets, s.chainRadius)
    let from: Dummy = struck
    for (const id of targets) {
      const to = this.dummies.find((d) => d.id === id)!
      const bolt = this.add.line(0, 0, from.x, from.y, to.x, to.y, 0x8fd3ff).setOrigin(0).setLineWidth(1)
      this.tweens.add({ targets: bolt, alpha: 0, duration: 200, onComplete: () => bolt.destroy() })
      to.hit(s.chainDamage)
      from = to
    }
    this.cameras.main.shake(80, 0.004)
  }

  private onPauseEvent(e: 'pause' | 'resume' | 'run:end') {
    gameEvents.emit(e)
    if (e === 'pause') {
      this.physics.pause()
      this.tweens.pauseAll()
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
      if (e === 'run:end') this.scene.start('Summary')
    }
  }

  update(time: number, delta: number) {
    const playing = !this.pause.paused
    // The rental runtime counts only active play (Review Focus 3 clamps big deltas there).
    gameEvents.emit('frame', delta, playing)
    if (!playing) return
    this.activeMs += Math.min(delta, TUNING.rental.maxDeltaMs)
    this.player.update(time)
    this.meter.update(this.activeMs, time)
  }
}
