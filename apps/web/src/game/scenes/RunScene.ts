import Phaser from 'phaser'
import { gameEvents } from '../events'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'

/** Greybox run. Rooms, player and enemies arrive in Tasks 4, 17-19. */
export class RunScene extends Phaser.Scene {
  constructor() { super('Run') }
  create() {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 320, 176, 0x2e2a3a).setStrokeStyle(2, 0x3a3547)
    this.add.text(4, 4, 'Run (greybox) - Esc to end', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' })
    gameEvents.emit('run:start')
    this.input.keyboard?.once('keydown-ESC', () => {
      gameEvents.emit('run:end')
      this.scene.start('Summary')
    })
  }
}
