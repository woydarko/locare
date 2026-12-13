import Phaser from 'phaser'

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot') }
  preload() {
    for (const id of ['vault-blade', 'storm-spear', 'ember-keris', 'rattan-ward']) this.load.image(`gear-${id}`, `/assets/gear/${id}.png`)
  }
  create() { this.scene.start('Title') }
}
