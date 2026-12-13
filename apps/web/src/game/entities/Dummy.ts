import Phaser from 'phaser'

let nextId = 0

/** Training dummy for the greybox room until real enemies land (Task 17): takes hits, flashes, respawns. */
export class Dummy extends Phaser.GameObjects.Rectangle {
  readonly id = `dummy-${nextId++}`
  hp = 6
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 12, 14, 0x7bc96f)
    this.setStrokeStyle(1, 0x0b0a0f)
    scene.add.existing(this)
  }
  hit(damage: number) {
    this.hp -= damage
    this.setFillStyle(0xffffff)
    this.scene.time.delayedCall(60, () => this.active && this.setFillStyle(this.hp > 0 ? 0x7bc96f : 0x6d6882))
    if (this.hp <= 0) this.scene.time.delayedCall(1200, () => { if (this.active) { this.hp = 6; this.setFillStyle(0x7bc96f) } })
  }
}
