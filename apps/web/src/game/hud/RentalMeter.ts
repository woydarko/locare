import Phaser from 'phaser'
import { formatAsset } from '@locare/shared/cwbtc'
import { sfx } from '../audio/sound'
import { pixelText } from '../pixel-font'
import { rentalState } from '../rental-state'
import { TUNING } from '../tuning'

/** Bottom-left HUD: gear icon + ring filling over 60 s of active play, minutes paid, amount spent, pending pulse. */
export class RentalMeter {
  private ring: Phaser.GameObjects.Graphics
  private label: Phaser.GameObjects.BitmapText
  private status: Phaser.GameObjects.BitmapText
  private icon?: Phaser.GameObjects.Image
  private lastMinutes = 0

  constructor(private scene: Phaser.Scene) {
    this.ring = scene.add.graphics().setDepth(100)
    this.label = pixelText(scene, 26, 168, '').setDepth(100)
    this.status = pixelText(scene, 26, 168, '', { color: 0xf2c14e }).setDepth(100)
    if (rentalState.gearId && scene.textures.exists(`gear-${rentalState.gearId}`)) this.icon = scene.add.image(12, 170, `gear-${rentalState.gearId}`).setDepth(100)
  }

  update(activeMs: number, now: number) {
    this.ring.clear()
    if (!rentalState.gearId) { this.label.setText(''); this.status.setText(''); return }
    const frac = (activeMs % TUNING.rental.minuteActiveMs) / TUNING.rental.minuteActiveMs
    const color = rentalState.pending && Math.floor(now / 250) % 2 === 0 ? 0xf2c14e : rentalState.active ? 0x4fb3a9 : 0x6d6882
    this.ring.lineStyle(2, color, 1).beginPath().arc(12, 170, 9, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2).strokePath()
    this.label.setText(`${rentalState.minutesPaid} min paid  ${formatAsset(rentalState.asset, rentalState.spent)}`)
    this.status.setText(rentalState.message ?? (rentalState.pending ? 'payment pending' : rentalState.fading ? 'rental ending' : ''))
    // Messages are too long to fit after the label, so they go above the key prompts.
    if (rentalState.message) this.status.setPosition(26, 141)
    else this.status.setPosition(this.label.x + this.label.width + 8, 168)
    this.icon?.setAlpha(rentalState.active ? 1 : 0.4)
    if (rentalState.minutesPaid > this.lastMinutes) {
      this.lastMinutes = rentalState.minutesPaid
      sfx(this.scene, 'coin', 0.6) // one soft chime per paid minute (F-12)
      const float = pixelText(this.scene, 26, 141, '+1 min', { color: 0xf2c14e }).setDepth(100)
      this.scene.tweens.add({ targets: float, y: 129, alpha: 0, duration: 900, onComplete: () => float.destroy() })
    }
  }
}
