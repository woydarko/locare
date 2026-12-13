import Phaser from 'phaser'
import { Player } from '../entities/Player'
import { gameEvents } from '../events'
import { createPauseController } from '../pause'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { TUNING } from '../tuning'

/** Greybox run: one room with the player. Rooms and enemies arrive in Tasks 17-19. */
export class RunScene extends Phaser.Scene {
  private player!: Player
  private pause = createPauseController((e) => this.onPauseEvent(e))
  private overlay?: Phaser.GameObjects.Container
  constructor() { super('Run') }

  create() {
    this.pause = createPauseController((e) => this.onPauseEvent(e))
    this.physics.world.setBounds(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32)
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 32, GAME_HEIGHT - 32, 0x2e2a3a).setStrokeStyle(2, 0x3a3547)
    this.add.text(4, 2, 'WASD move  J attack  K/Space dodge  L skill  Esc/P pause', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' })
    this.player = new Player(this, GAME_WIDTH / 2, GAME_HEIGHT / 2)
    this.player.onAttack.on('swing', (origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number) => {
      const r = TUNING.player.vaultBlade.range
      const arc = this.add.rectangle(origin.x + facing.x * r * 0.6, origin.y + facing.y * r * 0.6, damage === 2 ? 20 : 14, 6, 0xf2e9d8)
      arc.setRotation(Math.atan2(facing.y, facing.x))
      this.tweens.add({ targets: arc, alpha: 0, duration: TUNING.player.vaultBlade.swingMs, onComplete: () => arc.destroy() })
    })

    const kb = this.input.keyboard!
    kb.on('keydown-ESC', () => this.pause.toggle())
    kb.on('keydown-P', () => this.pause.toggle())
    kb.on('keydown-Q', () => this.pause.paused && this.pause.quit())
    const onHidden = () => { if (document.hidden) this.pause.onHidden() }
    const onBlur = () => this.pause.onHidden()
    document.addEventListener('visibilitychange', onHidden)
    addEventListener('blur', onBlur)
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', onHidden)
      removeEventListener('blur', onBlur)
    })
    gameEvents.emit('run:start')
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
      ])
    } else {
      this.overlay?.destroy()
      this.overlay = undefined
      this.physics.resume()
      this.tweens.resumeAll()
      if (e === 'run:end') this.scene.start('Summary')
    }
  }

  update(time: number) {
    if (!this.pause.paused) this.player.update(time)
  }
}
