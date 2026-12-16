import Phaser from 'phaser'
import { pixelText, textWidth } from '../pixel-font'
import { view } from '../view'
import { animate, art } from './art'
import { wrap } from './cast'
import type { Actor, VillageScene } from '../scenes/VillageScene'

const PARCHMENT = 0xf2e9d8
const INK = 0x221f2b
const NIGHT = 0x14121a
const SEEN = 'locare-village-seen'
const COIN = { x: 25, y: 1, size: 27 } // where the coin sits in logo-locare.png
const HINT = 'WASD to walk, E to interact'

/** Set once per page load: coming back from a run must not show the big logo again. */
let introDone = false

/** Names, speech, logo and hint of the village. A scene of its own, so the night never darkens what the player reads. Draws the state of VillageScene. */
export class VillageUi extends Phaser.Scene {
  private label?: Phaser.GameObjects.Container
  private labelOf = ''
  private bubble?: Phaser.GameObjects.Container
  private bubbleOf = ''
  private marker!: Phaser.GameObjects.Sprite
  private flag!: Phaser.GameObjects.Sprite
  private logo?: Phaser.GameObjects.Sprite
  private mark!: Phaser.GameObjects.Container
  private hint?: Phaser.GameObjects.Container
  private namesUntil = 0
  private names: { who: Actor; plate: Phaser.GameObjects.Container }[] = []

  constructor() { super('VillageUi') }

  create() {
    this.namesUntil = this.time.now + 5000
    Object.assign(this, { label: undefined, labelOf: '', bubble: undefined, bubbleOf: '', logo: undefined, hint: undefined, names: [] })
    this.marker = animate(this.add.sprite(0, 0, ...art(this, 'village-props', 'exclaim-0')).setOrigin(0.5, 1).setVisible(false), 'village-props:exclaim')
    this.flag = animate(this.add.sprite(0, 0, ...art(this, 'village-props', 'arrow-0')).setOrigin(0.5, 1).setVisible(false), 'village-props:arrow')
    // The corner mark is the coin cut out of the logo, with the name next to it.
    const coin = this.add.image(-COIN.x, -COIN.y, 'logo').setOrigin(0).setCrop(COIN.x, COIN.y, COIN.size, COIN.size)
    this.mark = this.add.container(0, 0, [coin, pixelText(this, COIN.size + 5, 10, 'LOCARE')]).setScrollFactor(0).setVisible(introDone)
    if (!introDone) this.intro()
    let seen = true
    try { seen = !!localStorage.getItem(SEEN) } catch { /* storage is blocked: no hint */ }
    if (!seen) this.hint = this.plate([HINT]).setScrollFactor(0)
    const place = () => {
      this.cameras.main.setSize(view.width, view.height)
      this.logo?.setPosition(view.width >> 1, 6)
      this.mark.setPosition(6, 6)
      // On a small window the quick menu needs the bottom row.
      this.hint?.setPosition(view.width >> 1, view.height - (view.width * view.zoom > 1150 ? 6 : Math.ceil(64 / view.zoom)))
    }
    place()
    this.scale.on('resize', place)
    this.events.once('shutdown', () => this.scale.off('resize', place))
  }

  private intro() {
    const big = view.width >= 320 && view.height >= 200 ? 2 : 1
    this.logo = this.add.sprite(0, 0, 'logo').setOrigin(0.5, 0).setScale(big).setScrollFactor(0).setDepth(10)
    if (this.anims.exists('logo-glint:glint')) this.time.delayedCall(500, () => this.logo?.active && this.logo.play({ key: 'logo-glint:glint', repeat: 0 }))
    this.time.delayedCall(2500, () => this.endIntro())
  }

  /** The big logo steps aside for a small mark in the corner. Also called when the player starts walking towards something. */
  endIntro() {
    if (introDone || !this.logo) return
    introDone = true
    const logo = this.logo
    this.tweens.add({ targets: logo, alpha: 0, duration: 350, ease: 'steps(4)', onComplete: () => logo.destroy() })
    this.mark.setVisible(true).setAlpha(0)
    this.tweens.add({ targets: this.mark, alpha: 1, delay: 250, duration: 350 })
  }

  private dropHint() {
    const h = this.hint
    if (!h) return
    this.hint = undefined
    try { localStorage.setItem(SEEN, '1') } catch { /* shows again next time */ }
    this.tweens.add({ targets: h, alpha: 0, duration: 300, onComplete: () => h.destroy() })
  }

  /** Dark name plate, centred on x and hanging above y. `key` draws a key cap in front. */
  private plate(rows: string[], key = ''): Phaser.GameObjects.Container {
    const cap = key ? 14 : 0
    const w = Math.max(...rows.map(textWidth)) + cap + 8
    const left = -(w >> 1)
    const g = this.add.graphics()
    g.fillStyle(NIGHT, 0.85).fillRect(left + 1, -13, w - 2, 13).fillRect(left, -12, w, 11)
    const parts: Phaser.GameObjects.GameObject[] = [g]
    if (key) {
      g.fillStyle(0x6d6882).fillRect(left + 3, -11, 11, 10).fillStyle(PARCHMENT).fillRect(left + 3, -11, 11, 8)
      parts.push(pixelText(this, left + 6, -11, key, { color: INK }).setDropShadow(0, 0, 0, 0))
    }
    parts.push(pixelText(this, left + 4 + cap, -10, rows[0], { color: PARCHMENT }))
    return this.add.container(0, 0, parts)
  }

  private speech(text: string): Phaser.GameObjects.Container {
    const rows = wrap(text, 130)
    const w = Math.max(...rows.map(textWidth)) + 12
    const h = rows.length * 10 + 7
    const left = -(w >> 1)
    const g = this.add.graphics()
    const shape = (color: number, grow: number) => {
      g.fillStyle(color).fillRect(left - grow, -h - 4 + 2 - grow, w + grow * 2, h - 4 + grow * 2).fillRect(left + 2 - grow, -h - 4 - grow, w - 4 + grow * 2, h + grow * 2)
      for (let i = 0; i < 3; i++) g.fillRect(-2 + i - grow, -4 + i, 5 - 2 * i + grow * 2, 1 + grow)
    }
    shape(0x0b0a0f, 1)
    shape(PARCHMENT, 0)
    const texts = rows.map((r, i) => pixelText(this, left + 6, -h - 4 + 5 + i * 10, r, { color: INK }).setDropShadow(0, 0, 0, 0))
    return this.add.container(0, 0, [g, ...texts])
  }

  update(time: number, delta: number) {
    const v = this.scene.get('Title') as VillageScene
    const cam = v.cameras.main
    this.cameras.main.setScroll(cam.scrollX, cam.scrollY)
    if (v.talked) this.dropHint()
    if (v.busy) this.endIntro()
    const bob = Math.round(Math.sin(time / 180))
    const { near, speech } = v

    const labelOf = near && speech?.who !== near ? `${near.person.id}:${v.keyName}` : ''
    if (labelOf !== this.labelOf) {
      this.label?.destroy()
      this.label = labelOf && near ? this.plate([near.person.label], v.keyName) : undefined
      this.labelOf = labelOf
    }
    // The four places to go are named at first. Later only the nearest one and those close by.
    if (!this.names.length) this.names = v.actors.filter((a) => a.person.open).map((who) => ({ who, plate: this.plate([who.person.label]) }))
    if (this.logo?.active) this.namesUntil = time + 5000
    const far = (a: Actor) => Math.hypot(a.x - v.feet.x, a.y - v.feet.y)
    const nearest = Math.min(...this.names.map((n) => far(n.who)))
    const aboveHint = this.hint ? cam.scrollY + this.hint.y - 20 : Infinity
    for (const { who, plate } of this.names) {
      const show = time < this.namesUntil || far(who) === nearest || far(who) < 70
      plate.setPosition(who.x, Math.min(who.y - who.tall - 2, aboveHint)).setVisible(near !== who && speech?.who !== who)
      plate.setAlpha(Phaser.Math.Clamp(plate.alpha + (show ? delta : -delta) / 400, 0, 0.85))
    }

    this.marker.setVisible(!!labelOf)
    if (near && this.label) {
      // Somebody standing in front of the player gets the plate at their feet, or it would cover the player.
      const below = near.y > v.feet.y + 4
      const y = Math.round(near.y) + (below ? 15 : -near.tall - 2)
      this.label.setPosition(this.keepIn(near.x, this.label), y)
      this.marker.setPosition(Math.round(near.x), (below ? Math.round(near.y) - near.tall : y - 14) + bob).setVisible(!below)
    }
    // Before the first talk an arrow over the gate shows where the game starts.
    const gate = v.gatekeeper
    this.flag.setVisible(!v.talked && !this.logo?.active && near !== gate && !v.menuOpen)
    this.flag.setPosition(gate.x, gate.y - gate.tall - 16 + bob)

    const bubbleOf = speech ? `${speech.who.person.id}:${speech.text}` : ''
    if (bubbleOf !== this.bubbleOf) {
      this.bubble?.destroy()
      this.bubble = speech ? this.speech(speech.text) : undefined
      this.bubbleOf = bubbleOf
    }
    if (speech && this.bubble) this.bubble.setPosition(this.keepIn(speech.who.x, this.bubble), Math.round(speech.who.y) - speech.who.tall - 1)
  }

  /** x that keeps a centred plate inside the window. */
  private keepIn(x: number, what: Phaser.GameObjects.Container) {
    const half = what.getBounds().width / 2 + 3
    const left = this.cameras.main.scrollX
    return Math.round(Phaser.Math.Clamp(x, left + half, Math.max(left + half, left + view.width - half)))
  }
}
