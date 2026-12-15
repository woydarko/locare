import Phaser from 'phaser'
import { gameEvents } from '../events'
import { pixelText } from '../pixel-font'
import { GAME_WIDTH } from '../scale'

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title') }
  create() {
    this.add.image(GAME_WIDTH / 2, 56, 'logo').setScale(2)
    pixelText(this, GAME_WIDTH / 2, 81, 'Rent legendary gear by the minute', { color: 0xa79f8f, align: 'center' })
    gameEvents.emit('title:ready')
  }
}
