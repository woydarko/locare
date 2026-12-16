import Phaser from 'phaser'
import { formatAsset } from '@locare/shared/cwbtc'
import { sfx } from '../audio/sound'
import { pixelText } from '../pixel-font'
import { rentalState } from '../rental-state'
import { GAME_HEIGHT } from '../scale'
import { TUNING } from '../tuning'
import { view } from '../view'

const Y = GAME_HEIGHT + 7
const TEXT_X = 22

/** Below the arena, left: gear icon in a ring that fills over 60 s of active play, minutes paid, amount spent, payment status. */
export class RentalMeter {
  /** True while a rental message needs the space of the key prompts. */
  talking = false
  private ring: Phaser.GameObjects.Graphics
  private label: Phaser.GameObjects.BitmapText
  private status: Phaser.GameObjects.BitmapText
  private icon?: Phaser.GameObjects.Image
  private lastMinutes = 0
  private wasActive = false

  constructor(private scene: Phaser.Scene) {
    this.ring = scene.add.graphics()
    this.label = pixelText(scene, TEXT_X, Y - 3, '')
    this.status = pixelText(scene, TEXT_X, Y - 3, '', { color: 0xf2c14e })
    if (rentalState.gearId && scene.textures.exists(`gear-${rentalState.gearId}`)) this.icon = scene.add.image(9, Y, `gear-${rentalState.gearId}`)
  }

  update(activeMs: number, now: number) {
    this.ring.clear()
    this.talking = false
    if (!rentalState.gearId) { this.label.setText(''); this.status.setText(''); return }
    const frac = (activeMs % TUNING.rental.minuteActiveMs) / TUNING.rental.minuteActiveMs
    const color = rentalState.pending && Math.floor(now / 250) % 2 === 0 ? 0xf2c14e : rentalState.active ? 0x4fb3a9 : 0x6d6882
    this.ring.lineStyle(2, color, 1).beginPath().arc(9, Y, 9, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2).strokePath()
    this.label.setText(`${rentalState.minutesPaid} min paid  ${formatAsset(rentalState.asset, rentalState.spent)}`)
    const status = rentalState.message ?? (rentalState.pending ? 'payment pending' : rentalState.fading ? 'rental ending' : '')
    this.talking = status !== ''
    // A long message in a narrow window wraps to two lines inside the bar.
    this.status.setMaxWidth(view.right - this.label.x - this.label.width - 12).setText(status)
    this.status.setPosition(this.label.x + this.label.width + 8, this.status.height > 14 ? Y - 8 : Y - 3)
    this.icon?.setAlpha(rentalState.active ? 1 : 0.4)
    if (rentalState.active !== this.wasActive) sfx(this.scene, (this.wasActive = rentalState.active) ? 'rental-start' : 'rental-end')
    if (rentalState.minutesPaid > this.lastMinutes) {
      this.lastMinutes = rentalState.minutesPaid
      sfx(this.scene, 'coin', 0.6) // one soft chime per paid minute (F-12)
      const float = pixelText(this.scene, TEXT_X, Y - 16, '+1 min', { color: 0xf2c14e })
      this.scene.tweens.add({ targets: float, y: Y - 30, alpha: 0, duration: 900, onComplete: () => float.destroy() })
    }
  }
}
