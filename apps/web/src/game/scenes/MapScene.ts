import Phaser from 'phaser'
import { footsteps, sfx } from '../audio/sound'
import { reducedMotion } from '../fx/ambience'
import { firstPad, padEdges, readPad, type PadState } from '../logic/gamepad'
import { reachStage, stageStates } from '../logic/progress'
import { pixelText } from '../pixel-font'
import { GAME_WIDTH } from '../scale'
import { fitArena, view } from '../view'
import { animate, art } from '../village/art'

const INK = 0x221f2b
const FADED = 0xa79f8f
const RED = 0x8c2727
const W = 64, H = 48 // a room on the map: 4x3 tiles
const GO = ['KeyE', 'Enter', 'Space', 'KeyJ', 'KeyK']

type Spot = { x: number; y: number }
/** (x, y) is the top left of the room. `way` leads from the stage before it; the last point is where the player stops. */
type Stage = { name: string; tiles: string; x: number; y: number; foes: [anim: string, dx: number][]; way: Spot[] }
const STAGES: Stage[] = [
  { name: 'Cellar', tiles: 'cellar', x: 18, y: 28, foes: [['moss-crawler:walk', 12], ['lantern-wisp:float', 52]], way: [{ x: 50, y: 148 }, { x: 50, y: 62 }] },
  { name: 'Forge', tiles: 'forge', x: 91, y: 88, foes: [['rust-hound:strafe', 12], ['shield-golem:march', 52]], way: [{ x: 50, y: 62 }, { x: 123, y: 62 }, { x: 123, y: 122 }] },
  { name: 'Reliquary', tiles: 'reliquary', x: 164, y: 28, foes: [['ember-bat:float', 12], ['ember-bat:float', 52]], way: [{ x: 123, y: 122 }, { x: 196, y: 122 }, { x: 196, y: 62 }] },
  { name: 'Vault Warden', tiles: 'reliquary', x: 237, y: 88, foes: [['vault-warden:march', 42]], way: [{ x: 196, y: 62 }, { x: 250, y: 62 }, { x: 250, y: 122 }] },
]
/** Rooms with their frame and the marks above or below them: no footprints there. */
const inRoom = (p: Spot) => STAGES.some((s) => p.x > s.x - 5 && p.x < s.x + W + 5 && p.y > s.y - 12 && p.y < s.y + H + 13)

export type MapData = { stage: number; /** Rooms per floor of this run. */ rooms: number[]; onGo: () => void }

/** The map of the vault, shown before every stage: the player walks from the last stage to the next one. Any confirm key or a click enters it. */
export class MapScene extends Phaser.Scene {
  private hero!: Phaser.GameObjects.Sprite
  private way: Spot[] = []
  private arrow!: Phaser.GameObjects.Sprite
  private pad: PadState | null = null
  private openedAt = 0
  private left = false
  private go: () => void = () => {}

  constructor() { super('Map') }

  create({ stage, rooms, onGo }: MapData) {
    Object.assign(this, { go: onGo, left: false, openedAt: this.time.now, pad: null })
    const states = stageStates(stage, reachStage(stage))
    const back = this.add.tileSprite(0, 0, 16, 16, 'cellar', 1).setOrigin(0).setTint(0x8a869a)
    this.add.rectangle(GAME_WIDTH / 2, 79, 296, 156, 0xf2e9d8) // for the canvas renderer, which has no nine-slice
    this.add.nineslice(GAME_WIDTH / 2, 80, 'map-paper', undefined, 320, 180, 16, 16, 16, 16)
    this.compass()
    this.ink(GAME_WIDTH / 2, -3, 'The Vault of Locare', INK)
    this.add.sprite(50, 164, ...art(this, 'buildings', 'dungeon-gate-0')).setOrigin(0.5, 0.93).setScale(0.5)
    STAGES.forEach((s, i) => {
      this.path(s.way, i <= stage)
      this.room(s, states[i], rooms[i] ?? 1)
    })
    const { name, way } = STAGES[stage]
    this.hero = this.add.sprite(way[0].x, way[0].y, 'player').setOrigin(0.5, 1).setDepth(10)
    this.arrow = animate(this.add.sprite(0, 0, ...art(this, 'village-props', 'arrow-0')).setOrigin(0.5, 1).setDepth(11), 'village-props:arrow')
    this.way = way.slice(1)
    if (reducedMotion()) { this.hero.setPosition(way.at(-1)!.x, way.at(-1)!.y); this.way = [] }
    this.hero.play(this.way.length ? 'player:walk' : 'player:idle')
    pixelText(this, GAME_WIDTH / 2, 178, `${firstPad() ? 'A' : 'E'} or click: ${stage === 3 ? 'face' : 'enter'} the ${name}`, { color: 0xf2c14e, align: 'center' })
    fitArena(this, () => back.setPosition(view.left, view.top).setSize(view.width, view.height))
    this.cameras.main.fadeIn(250)
    sfx(this, 'ui-open')
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => { if (!e.repeat && GO.includes(e.code)) this.leave() })
    this.input.on('pointerdown', () => this.leave())
  }

  private compass() {
    const g = this.add.graphics({ x: 286, y: 46 }).fillStyle(FADED)
    for (let i = 0; i < 13; i++) { const w = 1 + 2 * Math.floor((6 - Math.abs(i - 6)) / 3); g.fillRect(-(w >> 1), i - 6, w, 1).fillRect(i - 6, -(w >> 1), 1, w) }
    g.fillStyle(RED).fillRect(0, -10, 1, 4).fillRect(-1, -8, 3, 2)
    this.ink(286, 24, 'N', FADED)
  }

  /** Flat text on paper. */
  private ink(x: number, y: number, text: string, color: number) {
    return pixelText(this, x, y, text, { color, align: 'center' }).setDropShadow(0, 0, 0, 0)
  }

  /** Footprints between two rooms: red where the player has been, faint where nobody has walked yet. */
  private path(way: Spot[], walked: boolean) {
    const g = this.add.graphics().fillStyle(walked ? RED : FADED)
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], b = way[i]
      const d = Math.hypot(b.x - a.x, b.y - a.y)
      for (let t = 0; t <= d; t += 6) {
        const p = { x: Math.round(a.x + ((b.x - a.x) * t) / d), y: Math.round(a.y + ((b.y - a.y) * t) / d) }
        if (!inRoom(p) && p.y < 138) g.fillRect(p.x - 1, p.y - 1, a.y === b.y ? 3 : 2, a.y === b.y ? 2 : 3)
      }
    }
  }

  /** A small piece of the stage itself, its name and one mark per room. Stages nobody has seen are only shapes. */
  private room(s: Stage, state: 'done' | 'here' | 'known' | 'dark', rooms: number) {
    const dark = state === 'dark'
    const upper = s.y < 60
    const middle = s.x + W / 2
    this.add.rectangle(middle, s.y + H / 2, W + 6, H + 6, state === 'here' ? 0xf2a541 : INK)
    this.add.rectangle(middle, s.y + H / 2, W + 2, H + 2, 0x0b0a0f)
    const shade = (o: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite) => o.setTint(dark ? 0x8a869a : state === 'known' ? 0xa79f8f : 0xffffff)
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) shade(this.add.image(s.x + x * 16, s.y + y * 16, s.tiles, y === 0 ? (x === 1 || x === 2 ? 6 : 7) : (x + y * 2) % 5 === 0 ? 3 : 1).setOrigin(0))
    if (!dark) for (const x of [8, 56]) animate(this.add.sprite(s.x + x, s.y + 8, 'props', 'wall-torch-0'), 'props:wall-torch')
    if (state !== 'done') for (const [anim, dx] of s.foes) {
      const foe = this.add.sprite(s.x + dx, s.y + H - 3, anim.split(':')[0]).setOrigin(0.5, 1).play(anim).setFlipX(dx > W / 2)
      if (dark) foe.setTint(0x0b0a0f)
    }
    if (state === 'done') this.add.image(s.x + W - 10, s.y + H - 10, 'icons', 'check')
    this.ink(middle, upper ? s.y - 16 : s.y + H + 6, dark ? '???' : s.name, dark ? FADED : state === 'here' ? RED : INK)
    const g = this.add.graphics()
    for (let i = 0; i < rooms; i++) {
      const x = middle - rooms * 3 + i * 6, y = upper ? s.y + H + 5 : s.y - 9
      g.fillStyle(INK).fillRect(x, y, 5, 5)
      if (state !== 'done') g.fillStyle(0xf2e9d8).fillRect(x + 1, y + 1, 3, 3)
      else g.fillStyle(0xf2a541).fillRect(x + 1, y + 1, 3, 3)
    }
  }

  private leave() {
    if (this.left || this.time.now - this.openedAt < 300) return // the press that opened the map must not close it
    this.left = true
    sfx(this, 'ui-confirm')
    this.cameras.main.fadeOut(200)
    this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.stop(); this.go() })
  }

  update(time: number, delta: number) {
    const raw = firstPad()
    const pad = raw ? readPad(raw) : null
    if (pad && this.pad) { const down = padEdges(this.pad.held, pad.held); if (down.dodge || down.attack || down.pause) this.leave() }
    this.pad = pad
    const { hero } = this
    const to = this.way[0]
    if (to) {
      const d = Math.hypot(to.x - hero.x, to.y - hero.y), step = (70 * Math.min(delta, 50)) / 1000
      if (to.x !== hero.x) hero.setFlipX(to.x < hero.x)
      if (d <= step) { hero.setPosition(to.x, to.y); this.way.shift() } else hero.setPosition(hero.x + ((to.x - hero.x) / d) * step, hero.y + ((to.y - hero.y) / d) * step)
      footsteps(this, hero.x, hero.y)
      if (!this.way.length) hero.play('player:idle').setFlipX(false)
    }
    this.arrow.setVisible(!this.way.length).setPosition(hero.x, hero.y - 17 + Math.round(Math.sin(time / 180)))
  }
}
