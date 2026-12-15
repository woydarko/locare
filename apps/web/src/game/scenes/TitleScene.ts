import Phaser from 'phaser'
import { gameEvents } from '../events'
import { GAME_WIDTH } from '../scale'
import { fitArena } from '../view'

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title') }
  create() {
    this.add.image(GAME_WIDTH / 2, 56, 'logo').setScale(2)
    fitArena(this)
    gameEvents.emit('title:ready')
  }
}
