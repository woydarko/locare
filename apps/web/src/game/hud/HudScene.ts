import Phaser from 'phaser'
import { getSettings } from '../../settings'
import { pixelText } from '../pixel-font'
import { GAME_HEIGHT, GAME_WIDTH } from '../scale'
import { fitArena, view } from '../view'
import { hud, type Prompt } from './hud-state'
import { RentalMeter } from './RentalMeter'

const TOP = -16 // hearts are 16 px and sit right above the arena wall
const PROMPT_Y = GAME_HEIGHT + 7
const PROMPTS: [Prompt, string[], number][] = [['move', ['w', 'a', 's', 'd'], 130], ['attack', ['j'], 226], ['dodge', ['k'], 276]]

/** Everything the player reads, outside the arena and above its light, shake and flash. Draws hud-state.ts; holds no game logic. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = []
  private room!: Phaser.GameObjects.BitmapText
  private echo!: Phaser.GameObjects.BitmapText
  private bossBar!: Phaser.GameObjects.Container
  private bossFill!: Phaser.GameObjects.Rectangle
  private prompts!: Record<Prompt, Phaser.GameObjects.Container>
  private pausePanel!: Phaser.GameObjects.Container
  private meter!: RentalMeter
  private banner = ''

  constructor() { super('Hud') }

  create() {
    this.banner = ''
    this.hearts = Array.from({ length: hud.hearts }, (_, i) => this.add.image(1 + i * 16, TOP, 'heart', 'full').setOrigin(0))
    this.room = pixelText(this, GAME_WIDTH - 2, TOP + 5, '', { align: 'right' })
    this.echo = pixelText(this, GAME_WIDTH - 2, TOP + 5, '', { color: 0xf2c14e, align: 'right' })
    this.bossFill = this.add.rectangle(-59, 0, 118, 4, 0xd94a4a).setOrigin(0, 0.5)
    this.bossBar = this.add.container(172, TOP + 8, [this.add.rectangle(0, 0, 122, 8, 0x6d6882), this.add.rectangle(0, 0, 120, 6, 0x0b0a0f), this.bossFill]).setVisible(false)
    this.meter = new RentalMeter(this)
    this.prompts = Object.fromEntries(PROMPTS.map(([name, keys, x]) => [name, this.add.container(x, PROMPT_Y, [
      ...keys.map((k, i) => this.add.image(i * 16 + 8, 1, 'keycaps', `${k}-up`)),
      pixelText(this, keys.length * 16 + 3, -3, name),
    ])])) as Record<Prompt, Phaser.GameObjects.Container>
    const dim = this.add.rectangle(0, 0, 1, 1, 0x14121a, 0.8).setOrigin(0)
    this.pausePanel = this.add.container(0, 0, [
      dim,
      pixelText(this, GAME_WIDTH / 2, 63, 'PAUSED', { scale: 2, align: 'center' }),
      pixelText(this, GAME_WIDTH / 2, 97, 'Esc/P/Start: resume    Q/Back: quit run', { color: 0xa79f8f, align: 'center' }),
    ]).setDepth(200).setVisible(false)
    fitArena(this, () => dim.setPosition(view.left, view.top).setSize(view.width, view.height))
  }

  update(time: number) {
    this.hearts.forEach((h, i) => h.setFrame(hud.halfHearts >= (i + 1) * 2 ? 'full' : hud.halfHearts === i * 2 + 1 ? 'half' : 'empty'))
    this.room.setText(hud.room)
    this.echo.setText(hud.echo).setX(this.room.x - this.room.width - 8)
    this.bossBar.setVisible(hud.boss !== null)
    this.bossFill.setSize(Math.round(118 * Math.max(0, hud.boss ?? 0)), 4)
    this.pausePanel.setVisible(hud.paused)
    this.meter.update(hud.activeMs, time)
    for (const [name] of PROMPTS) this.prompts[name].setVisible(!this.meter.talking && (hud.prompts[name] || getSettings().alwaysShowPrompts))
    if (hud.banner && hud.banner !== this.banner) this.showBanner(hud.banner)
    this.banner = hud.banner
  }

  private showBanner(text: string) {
    const t = pixelText(this, GAME_WIDTH / 2, 53, text, { color: 0xf2c14e, scale: 2, align: 'center' }).setDepth(150)
    this.tweens.add({ targets: t, alpha: 0, delay: 1200, duration: 600, onComplete: () => t.destroy() })
  }
}
