import Phaser from 'phaser'
import { ambience, footsteps, playMusic, positional, setListener, setMenuOpen, setSurface, sfx, type SfxKey } from '../audio/sound'
import { gameEvents } from '../events'
import type { Ambience } from '../fx/ambience'
import { puff } from '../fx/effects'
import { tryDodge, type DodgeState } from '../logic/combat'
import { firstPad, padEdges, readPad, type PadState } from '../logic/gamepad'
import { TUNING } from '../tuning'
import { view } from '../view'
import { animate, art } from '../village/art'
import { CAST, linesFor, type Person, type Target } from '../village/cast'
import { decorate } from '../village/decor'
import { find, SOLID, SPAWN, WAKE, WORLD, type Spot } from '../village/map'
import { findPath, moveFeet } from '../village/walk'
import type { RunOutcome } from './RunScene'

const REACH = 32 // px between feet to talk to somebody
const DOOR = 22 // px to the middle of a building's front
const CHAT_MS = 2500
const MOVE: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

const VOICE: Record<string, SfxKey> = { gatekeeper: 'voice-gatekeeper', blacksmith: 'voice-blacksmith', merchant: 'voice-merchant', tinker: 'voice-tinker', cat: 'cat-meow' }

/** Somebody or something the player can talk to. (x, y) is at the feet. */
export type Actor = {
  person: Person
  sprite: Phaser.GameObjects.Sprite
  x: number
  y: number
  tall: number
  door?: Spot
  /** What a click has to hit. */
  areas: Phaser.GameObjects.Sprite[]
  next: number // index of the next line
  way: Spot[]
  restUntil: number
}

/** Main menu: a night village to walk through. People open Play, Armory, My Stall and Settings through the `village:open` event. */
export class VillageScene extends Phaser.Scene {
  near: Actor | null = null
  speech: { who: Actor; text: string; until: number; leash: number } | null = null
  /** The player used the village at least once since the page loaded. */
  talked = false
  /** The player is moving or talking, so the intro can step aside. */
  busy = false
  actors: Actor[] = []
  private hero!: Phaser.GameObjects.Sprite
  private facing = new Phaser.Math.Vector2(0, -1)
  feet: Spot = { ...SPAWN }
  private way: Spot[] = []
  private goal: Actor | null = null
  private roll = { until: 0, dir: new Phaser.Math.Vector2(), state: { lastDodgeMs: -Infinity, extraSpent: false } as DodgeState }
  private wantRoll = false
  private held = new Set<string>()
  /** Keys that are down, also while a screen is open: only a fresh press may open something. */
  private down = new Set<string>()
  private pad: PadState | null = null
  private lag = new Phaser.Math.Vector2()
  /** Speaks when the open screen closes. Null when the quick menu opened it. */
  private speaksNext: Actor | null = null
  private hadMenu = false
  private asleep = false
  private opening?: Target
  private atPortal = false
  private upAt = 0
  private air!: Ambience
  private lastStep = 0
  private wasRolling = false
  private introUntil = 0
  private living: (time: number, delta: number) => void = () => {}
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor() { super('Title') }

  get menuOpen() { return !!document.querySelector('.overlay') }
  get gatekeeper() { return this.actors.find((a) => a.person.open === 'play')! }
  /** Cap drawn in front of a name. */
  get keyName() { return this.pad ? 'A' : 'E' }

  create() {
    const back = this.registry.has('outcome') // set by RunScene: the player comes back from the dungeon
    Object.assign(this, { near: null, speech: null, opening: undefined, speaksNext: null, hadMenu: false, way: [], goal: null, busy: false, wantRoll: false, atPortal: false, asleep: back, feet: { ...(back ? WAKE : SPAWN) } })
    this.held.clear()
    this.down.clear()
    this.anims.resumeAll() // shared by all scenes, and still paused after quitting from the pause panel
    this.roll.until = 0
    this.facing.set(0, back ? 1 : -1)
    const { buildings, update, air, lights } = decorate(this, this.calm)
    this.living = update
    this.air = air
    this.hero = this.add.sprite(this.feet.x, this.feet.y, 'player').setOrigin(0.5, 1)
    if (back) this.hero.setFrame('death-1')
    this.actors = CAST.map((p) => this.cast(p, buildings))
    if (back) this.speaksNext = this.gatekeeper
    for (const s of [this.hero, ...this.actors.filter((a) => a.person.id !== 'board').map((a) => a.sprite)]) air.shadow(s, s.height > 12 ? 'm' : 's', -1)
    // The player carries a faint light, so nobody gets lost in the dark.
    lights.everyFrame((add) => add({ x: this.feet.x, y: this.feet.y - 8, radius: 46, color: 0xffe0b0, intensity: 0.2, glow: 0, shadows: false }))
    // First visit: the view starts above the gate, where the logo is, and comes down to the square.
    this.lag.set(0, back || this.calm || this.talked ? 0 : -70)
    this.introUntil = this.time.now + 1200
    ambience(this, 'amb-village-night')
    if (!back) playMusic(this, 'music-village') // after a run it starts when the player wakes up
    setSurface('grass')
    for (const p of find('C')) positional(this, 'fire-crackle', p.x, p.y - 8)
    for (const p of find('A')) positional(this, 'fire-crackle', p.x + 15, p.y - 12)
    positional(this, 'portal-hum', this.gatekeeper.door!.x, this.gatekeeper.door!.y - 16)
    this.listen()
    const fit = () => { this.cameras.main.setSize(view.width, view.height); this.follow(0) }
    fit()
    this.scale.on('resize', fit)
    this.scene.launch('VillageUi')
    this.events.once('shutdown', () => { this.scale.off('resize', fit); this.scene.stop('VillageUi') })
    gameEvents.emit('title:ready')
  }

  private cast(person: Person, buildings: Record<string, Phaser.GameObjects.Sprite>): Actor {
    const spot = person.home ?? find(person.at!)[0]
    const house = person.building ? buildings[person.building] : undefined
    const sprite = person.id === 'board' ? buildings.N : this.add.sprite(spot.x, spot.y, ...art(this, 'npcs', `${person.id}-idle-0`)).setOrigin(0.5, 1)
    sprite.setDepth(spot.y)
    if (person.id !== 'board') animate(sprite, `npcs:${person.id}-idle`)
    return {
      person, sprite, x: spot.x, y: spot.y, tall: sprite.height, next: Phaser.Math.Between(0, 2), way: [], restUntil: Phaser.Math.Between(500, 3000),
      areas: house ? [sprite, house] : [sprite], door: house && { x: house.x, y: house.y + 8 },
    }
  }

  private listen() {
    // Plain DOM events, not Phaser keys: Phaser queues presses while the game sleeps behind a menu and would replay them here.
    const down = (e: KeyboardEvent) => {
      const fresh = !e.repeat && !this.down.has(e.code)
      this.down.add(e.code)
      if (this.menuOpen || e.ctrlKey || e.metaKey || e.altKey) return
      if (MOVE[e.code]) {
        this.held.add(e.code)
        ;(document.activeElement as HTMLElement | null)?.blur() // walking leaves the quick menu, so Enter talks again
      } else if (!fresh) return
      else if (e.code === 'KeyK') this.wantRoll = true
      // Enter and Space belong to a focused button of the quick menu.
      else if (e.code === 'KeyE' || ((e.code === 'Enter' || e.code === 'Space') && !(e.target as Element).closest?.('button, a, input, select'))) this.act(e.code === 'Space')
    }
    const up = (e: KeyboardEvent) => { this.held.delete(e.code); this.down.delete(e.code) }
    const blur = () => { this.held.clear(); this.down.clear() }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', blur)
    this.events.once('shutdown', () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur) })
    const cam = this.cameras.main
    const under = (p: Phaser.Input.Pointer) => {
      const x = p.x + cam.scrollX, y = p.y + cam.scrollY
      // People stand in front of buildings: try them first.
      return [0, 1].map((i) => this.actors.find((a) => a.areas[i]?.getBounds().contains(x, y))).find(Boolean)
    }
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.input.manager.canvas.style.setProperty('cursor', under(p) ? 'pointer' : 'default'))
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.menuOpen) return
      ;(document.activeElement as HTMLElement | null)?.blur()
      const who = under(p)
      if (who && who === this.near) return this.talk(who)
      this.goal = who ?? null
      const to = who ? who.door && !who.sprite.getBounds().contains(p.x + cam.scrollX, p.y + cam.scrollY) ? who.door : who : { x: p.x + cam.scrollX, y: p.y + cam.scrollY + 2 }
      this.way = findPath(SOLID, this.feet, to)
      if (!who && this.way.length) puff(this, this.way.at(-1)!.x, this.way.at(-1)!.y - 2, 'dust')
    })
    this.events.once('shutdown', () => this.input.manager.canvas.style.removeProperty('cursor'))
  }

  /** The interact key. Space and gamepad A roll when there is nobody to talk to. */
  private act(rollInstead = false) {
    if (this.near) this.talk(this.near)
    else if (rollInstead) this.wantRoll = true
  }

  /** A screen opens at once. Somebody without one answers; a second press ends the answer. */
  private talk(who: Actor) {
    this.talked = this.busy = true
    this.way = []
    this.goal = null
    this.facing.set(who.x - this.feet.x || this.facing.x, who.y - this.feet.y).normalize()
    const again = this.speech?.who === who
    this.hush()
    if (who.person.open) {
      this.opening = who.person.open
      this.speaksNext = who.person.open === 'play' ? null : who
      sfx(this, 'ui-open')
    } else if (!again) this.say(who)
  }

  private say(who: Actor) {
    const lines = linesFor(who.person, (this.registry.get('outcome') as RunOutcome | undefined)?.result)
    if (!lines.length) return
    this.hush()
    sfx(this, VOICE[who.person.id] ?? 'interact')
    this.speech = { who, text: lines[who.next++ % lines.length], until: this.time.now + CHAT_MS, leash: Math.max(1.8, this.away(who) + 0.8) }
    who.way = []
    who.sprite.setFlipX(this.feet.x < who.x)
    animate(who.sprite, `npcs:${who.person.id}-${this.anims.exists(`npcs:${who.person.id}-talk`) ? 'talk' : 'idle'}`)
  }

  private hush() {
    const who = this.speech?.who
    this.speech = null
    if (who) { who.restUntil = this.time.now + 1500; animate(who.sprite, `npcs:${who.person.id}-idle`) }
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000
    this.living(time, delta)
    const raw = firstPad()
    const pad = raw ? readPad(raw) : null
    const pressed = pad ? padEdges(this.pad?.held, pad.held) : null
    this.pad = pad
    setMenuOpen(this.menuOpen)
    if (this.menuOpen) {
      this.hadMenu = true
      this.held.clear()
      this.way = []
      this.hush()
      this.wantRoll = false
    } else {
      if (this.hadMenu) { // the screen has just closed
        if (this.asleep) { this.asleep = false; this.restUp(); playMusic(this, 'music-village') }
        if (this.speaksNext) this.say(this.speaksNext)
        this.speaksNext = null
      } else if (pressed?.dodge) this.act(true) // a button held while the screen closed is not a fresh press
      this.hadMenu = false
      this.move(time, dt)
      this.notice(time)
    }
    this.wander(time, dt)
    this.follow(dt)
    // Last, because Play stops this scene at once.
    const { opening } = this
    this.opening = undefined
    if (opening) gameEvents.emit('village:open', opening)
  }

  private restUp() { this.upAt = this.time.now + 450 }

  private move(time: number, dt: number) {
    if (time < this.upAt) return // getting up in front of the gate
    const input = new Phaser.Math.Vector2()
    for (const k of this.held) { input.x += MOVE[k][0]; input.y += MOVE[k][1] }
    input.set(Math.sign(input.x), Math.sign(input.y)).normalize()
    if (input.lengthSq() === 0 && this.pad) input.set(this.pad.move.x, this.pad.move.y)
    if (input.lengthSq() > 0) { this.way = []; this.goal = null }
    const speed = TUNING.player.speed
    while (this.way.length && Math.hypot(this.way[0].x - this.feet.x, this.way[0].y - this.feet.y) < speed * dt) this.way.shift()
    if (this.way.length) input.set(this.way[0].x - this.feet.x, this.way[0].y - this.feet.y).normalize()
    const moving = input.lengthSq() > 0
    if (moving) { this.facing.copy(input); this.busy = true }

    const { durationMs, distance } = TUNING.player.dodge
    if (this.wantRoll) {
      this.wantRoll = false
      const d = tryDodge(this.roll.state, time, false)
      if (d.ok) {
        this.roll = { until: time + durationMs, dir: this.facing.clone().normalize(), state: d.state }
        sfx(this, 'dodge')
        puff(this, this.feet.x, this.feet.y - 4, 'dust')
      }
    }
    const rolling = time < this.roll.until
    const v = rolling ? this.roll.dir.clone().scale(distance / (durationMs / 1000)) : input.scale(speed)
    const before = this.feet
    this.feet = moveFeet(SOLID, before, v.x * dt, v.y * dt)
    if (this.way.length && !rolling && Math.hypot(this.feet.x - before.x, this.feet.y - before.y) < speed * dt * 0.1) this.way = [] // stuck
    if (moving && !rolling && time > this.lastStep + 230) { this.lastStep = time; this.air.step(this.feet.x, this.feet.y) }
    if (this.wasRolling && !rolling) this.air.landing(this.feet.x, this.feet.y)
    this.wasRolling = rolling
    this.hero.setPosition(this.feet.x, this.feet.y).setDepth(this.feet.y)
    setListener(this.feet.x, this.feet.y)
    if (!rolling) footsteps(this, this.feet.x, this.feet.y)
    if (this.facing.x !== 0) this.hero.setFlipX(this.facing.x < 0)
    this.hero.play(rolling ? 'player:roll' : moving ? 'player:walk' : 'player:idle', true)
  }

  /** Distance to a person or their door; under 1 is close enough to interact. */
  private away(a: Actor) {
    return Math.min(Math.hypot(a.x - this.feet.x, a.y - this.feet.y) / REACH, a.door ? Math.hypot(a.door.x - this.feet.x, a.door.y - this.feet.y) / DOOR : Infinity)
  }

  private notice(time: number) {
    const away = (a: Actor) => this.away(a)
    const close = this.actors.filter((a) => away(a) < 1).sort((a, b) => Number(!a.person.open) - Number(!b.person.open) || away(a) - away(b))
    this.near = close[0] ?? null
    if (this.goal && (away(this.goal) < 0.8 || (!this.way.length && away(this.goal) < 1))) this.talk(this.goal)
    if (this.goal && !this.way.length) { // it walked on, or the way was lost: look again, give up when there is none
      this.way = findPath(SOLID, this.feet, this.goal)
      if (!this.way.length) this.goal = null
    }
    // Walking into the portal is the same as asking for a run.
    const gate = this.gatekeeper
    const inPortal = Math.abs(this.feet.x - gate.door!.x) < 14 && this.feet.y < gate.door!.y - 1
    if (inPortal && !this.atPortal) this.talk(gate)
    this.atPortal = inPortal
    const s = this.speech
    if (s && (away(s.who) > s.leash || time > s.until)) this.hush() // walked off, or said
  }

  /** Villagers and the cat stroll around their home, rest, and stop for a talk. */
  private wander(time: number, dt: number) {
    for (const a of this.actors) {
      const home = a.person.home
      if (!home || this.speech?.who === a) continue
      if (!a.way.length && time > a.restUntil) {
        a.way = findPath(SOLID, a, { x: home.x + Phaser.Math.Between(-56, 56), y: home.y + Phaser.Math.Between(-28, 28) })
        a.restUntil = time + Phaser.Math.Between(4000, 9000)
      }
      const to = a.way[0]
      if (to) {
        const d = Math.hypot(to.x - a.x, to.y - a.y)
        const step = Math.min(d, 26 * dt)
        if (d < 0.5) a.way.shift()
        else { a.x += ((to.x - a.x) / d) * step; a.y += ((to.y - a.y) / d) * step; a.sprite.setFlipX(to.x < a.x) }
      }
      a.sprite.setPosition(Math.round(a.x), Math.round(a.y)).setDepth(a.y)
      animate(a.sprite, `npcs:${a.person.id}-${a.way.length ? 'walk' : 'idle'}`)
    }
  }

  /** Camera: trails the player a little, moves in whole pixels, never leaves the world, centres a world smaller than the window. */
  private follow(dt: number) {
    const ahead = { x: this.facing.x * 10 * Number(this.busy), y: this.facing.y * 6 * Number(this.busy) }
    const ease = this.busy ? 1 - Math.exp(-dt * 2.5) : this.time.now < this.introUntil ? 0 : 1 - Math.exp(-dt * 1.6)
    this.lag.x += (ahead.x - this.lag.x) * ease
    this.lag.y += (ahead.y - this.lag.y) * ease
    const axis = (feet: number, lag: number, size: number, world: number) => (size >= world ? -Math.floor((size - world) / 2) : Phaser.Math.Clamp(Math.round(feet) + Math.round(lag) - (size >> 1), 0, world - size))
    this.cameras.main.setScroll(axis(this.feet.x, this.lag.x, view.width, WORLD.width), axis(this.feet.y, this.lag.y, view.height, WORLD.height))
  }
}
