import Phaser from 'phaser'
import { GAME_WIDTH } from '../scale'

export class SummaryScene extends Phaser.Scene {
  constructor() { super('Summary') }
  create() {
    this.add.text(GAME_WIDTH / 2, 70, 'RUN OVER', { fontFamily: 'monospace', fontSize: '16px', color: '#F2E9D8' }).setOrigin(0.5)
    this.add.text(GAME_WIDTH / 2, 110, 'Enter: play again', { fontFamily: 'monospace', fontSize: '8px', color: '#A79F8F' }).setOrigin(0.5)
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Run'))
  }
}
