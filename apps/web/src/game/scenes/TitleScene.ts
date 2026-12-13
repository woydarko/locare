import Phaser from 'phaser'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title') }
  create() {
    this.add.text(GAME_WIDTH / 2, 60, 'LOCARE', { fontFamily: 'monospace', fontSize: '24px', color: '#F2A541' }).setOrigin(0.5)
    this.add.text(GAME_WIDTH / 2, 84, 'Rent legendary gear by the minute', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' }).setOrigin(0.5)
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Run'))
  }
}
