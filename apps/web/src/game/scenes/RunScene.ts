import Phaser from 'phaser'
import { Player } from '../entities/Player'
import { gameEvents } from '../events'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { TUNING } from '../tuning'

/** Greybox run: one room with the player. Rooms and enemies arrive in Tasks 17-19. */
export class RunScene extends Phaser.Scene {
  private player!: Player
  constructor() { super('Run') }

  create() {
    this.physics.world.setBounds(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32)
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 32, GAME_HEIGHT - 32, 0x2e2a3a).setStrokeStyle(2, 0x3a3547)
    this.add.text(4, 2, 'WASD move  J attack  K/Space dodge  Esc end', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' })
    this.player = new Player(this, GAME_WIDTH / 2, GAME_HEIGHT / 2)
    this.player.onAttack.on('swing', (origin: Phaser.Math.Vector2, facing: Phaser.Math.Vector2, damage: number) => {
      const r = TUNING.player.vaultBlade.range
      const arc = this.add.rectangle(origin.x + facing.x * r * 0.6, origin.y + facing.y * r * 0.6, damage === 2 ? 20 : 14, 6, 0xf2e9d8)
      arc.setRotation(Math.atan2(facing.y, facing.x))
      this.tweens.add({ targets: arc, alpha: 0, duration: TUNING.player.vaultBlade.swingMs, onComplete: () => arc.destroy() })
    })
    gameEvents.emit('run:start')
    this.input.keyboard?.once('keydown-ESC', () => {
      gameEvents.emit('run:end')
      this.scene.start('Summary')
    })
  }

  update(time: number) { this.player.update(time) }
}
