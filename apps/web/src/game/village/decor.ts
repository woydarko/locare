import Phaser from 'phaser'
import { Ambience } from '../fx/ambience'
import { createLighting } from '../fx/lighting'
import { tileColors } from '../fx/lighting-dungeon'
import { animate, art } from './art'
import { COLS, DECALS, find, LIGHTS, opacity, ROWS, TILE, tileName, WORLD, type Spot } from './map'

const BUILDINGS: Record<string, string> = { G: 'dungeon-gate', A: 'armory', M: 'stall', K: 'tinker-hut', H: 'house-a', I: 'house-b', W: 'well', N: 'notice-board' }
/** Where the walls meet the ground, as a share of the height: the door step in front of them lies on the ground. */
const FOOT: Record<string, number> = { 'dungeon-gate': 0.93, armory: 0.93, stall: 0.93, 'tinker-hut': 0.94, 'house-a': 0.94, 'house-b': 0.94, well: 0.92, 'tree-a': 0.94, 'tree-b': 0.94, 'tree-c': 0.94, 'notice-board': 0.93 }
/** Chimney mouth, from the foot of the building. */
const CHIMNEYS: Record<string, Spot> = { A: { x: -1, y: -53 }, K: { x: 10, y: -43 }, H: { x: -15, y: -47 }, I: { x: 14, y: -43 } }
/** Sprites are sorted by their feet, up to the height of the world. The light lies on top of all of them; what glows by itself is above it. */
const NIGHT = WORLD.height + 10
const GLOW = NIGHT + 1
const AMBIENT = 0x5468a0
const FLAT: [string, number][] = [['water', 0x1e3d42], ['shore', 0x1e3d42], ['dirt', 0x6e6559], ['cobble', 0x4f4a61], ['fence', 0x8f4b22], ['hedge', 0x7bc96f], ['wood', 0x8f4b22], ['rock', 0x6d6882], ['', 0x274d32]]

/** Draws the village and everything in it that moves by itself. `calm` (reduced motion) keeps fires and water, slowly, and drops the rest. */
export function decorate(scene: Phaser.Scene, calm: boolean) {
  const add = (atlas: string, frame: string, p: Spot) => scene.add.sprite(p.x, p.y, ...art(scene, atlas, frame)).setOrigin(0.5, 1).setDepth(p.y)
  const prop = (frame: string, p: Spot) => add('village-props', frame, p)
  const layer = ground(scene)

  const decal = (frame: string, x: number, y: number) => scene.add.sprite(x, y, ...art(scene, 'decals', frame)).setDepth(-9)
  const glints: Phaser.GameObjects.Rectangle[] = []
  for (const [frame, x, y] of DECALS) {
    const s = decal(frame, x, y)
    if (frame !== 'puddle-0') continue
    animate(s, 'decals:puddle').anims.timeScale = calm ? 0.15 : 0.4
    glints.push(scene.add.rectangle(x - 4, y + 1, 5, 1, 0xf2c14e).setDepth(-8), scene.add.rectangle(x - 3, y + 2, 3, 1, 0xffffff).setDepth(-8)) // the lamp in the water
  }
  // Two banners on poles flank the gate.
  for (const x of [280, 360]) {
    scene.add.rectangle(x, 96, 4, 30, 0x0b0a0f).setOrigin(0.5, 0).setDepth(124)
    scene.add.rectangle(x, 96, 2, 29, 0x6d6882).setOrigin(0.5, 0).setDepth(124)
    animate(prop('banner-0', { x, y: 100 }).setDepth(125), 'village-props:banner', calm)
  }

  const buildings: Record<string, Phaser.GameObjects.Sprite> = {}
  for (const [letter, name] of Object.entries(BUILDINGS)) {
    const p = find(letter)[0]
    const moves = scene.anims.exists(`buildings:${name}`) || name === 'stall' || name === 'dungeon-gate'
    buildings[letter] = animate(add('buildings', moves ? `${name}-0` : name, p).setOrigin(0.5, FOOT[name]), `buildings:${name}`, calm)
  }
  for (const [letter, frame] of [['c', 'crate'], ['b', 'barrel'], ['v', 'anvil']]) for (const p of find(letter)) prop(frame, p)
  for (const [letter, name] of [['L', 'lamp-post'], ['C', 'campfire']]) {
    for (const p of find(letter)) {
      const s = animate(prop(`${name}-0`, p), `village-props:${name}`, calm)
      if (s.anims.isPlaying) s.anims.setProgress(Math.random()) // lamps must not flicker together
    }
  }

  // A tree is drawn in two parts: the crown leans by a pixel when the wind passes.
  const crowns: { crown: Phaser.GameObjects.Image; x: number }[] = []
  const autumn = find('O')
  for (const p of [...find('T'), ...autumn]) {
    const name = autumn.includes(p) ? 'tree-c' : (p.x / 8 + p.y) % 3 < 1.5 ? 'tree-a' : 'tree-b'
    if (name === 'tree-c') { decal('leaves-0', p.x - 9, p.y + 2); decal('leaves-1', p.x + 11, p.y - 1) }
    const [key, frame] = art(scene, 'buildings', name)
    const trunk = scene.add.image(p.x, p.y, key, frame).setOrigin(0.5, FOOT[name]).setDepth(p.y)
    if (calm) continue
    const cut = Math.round(trunk.height * 0.55)
    trunk.setCrop(0, cut, trunk.width, trunk.height - cut)
    crowns.push({ crown: scene.add.image(p.x, p.y, key, frame).setOrigin(0.5, FOOT[name]).setDepth(p.y).setCrop(0, 0, trunk.width, cut), x: p.x })
  }

  // Smoke: puffs that rise one after the other, grow through their frames and thin out.
  const puffs = calm ? [] : Object.entries(CHIMNEYS).flatMap(([letter, d]) => [0, 1, 2].map((i) => ({ puff: prop('smoke-0', { x: 0, y: 0 }).setDepth(WORLD.height), x: buildings[letter].x + d.x, y: buildings[letter].y + d.y, t: i / 3 })))

  // Fireflies over the grass and leaves from the trees: single pixels, a handful each.
  const bugs = calm ? [] : Array.from({ length: 16 }, (_, i) => ({ dot: scene.add.rectangle(0, 0, 1, 1, i % 3 ? 0xf2c14e : 0xa8d46f).setDepth(GLOW), x: Phaser.Math.Between(40, WORLD.width - 40), y: Phaser.Math.Between(60, WORLD.height - 40), t: Math.random() * 100 }))
  const trees = [...find('T'), ...autumn, ...autumn, ...autumn] // autumn trees drop more
  const leaves = calm ? [] : Array.from({ length: 10 }, (_, i) => ({ leaf: scene.add.rectangle(0, 0, 2, 1, i % 2 ? 0x7bc96f : 0xa8d46f).setDepth(WORLD.height), from: trees[0], age: Math.random() * -6 }))
  let waterAt = 0

  const update = (time: number, delta: number) => {
    if (layer && time > waterAt) { waterAt = time + (calm ? 1600 : 520); layer.swapByIndex(layer.getData('w0'), layer.getData('w1')) }
    for (const { crown, x } of crowns) crown.x = x + (Math.sin(time / 1300 - x / 90) > 0.45 ? 1 : 0)
    for (const { puff, x, y, t } of puffs) {
      const age = (time / 4200 + t) % 1
      const step = Math.floor(age * 6)
      if (scene.textures.exists('village-props')) puff.setFrame(`smoke-${step}`)
      puff.setPosition(Math.round(x + age * age * 10), Math.round(y + 4 - age * 20)).setAlpha(0.55 * (1 - step / 6))
    }
    glints.forEach((g, i) => g.setVisible(Math.sin(time / (calm ? 4000 : 900) + i * 2) > -0.6))
    for (const b of bugs) {
      const t = time / 1000 + b.t
      b.dot.setPosition(Math.round(b.x + Math.sin(t * 0.5) * 22 + Math.sin(t * 1.3) * 5), Math.round(b.y + Math.cos(t * 0.4) * 12 + Math.sin(t * 1.7) * 3)).setAlpha(Math.sin(t * 1.9) > 0.1 ? 1 : 0)
    }
    for (const l of leaves) {
      l.age += delta / 1000
      if (l.age > 3) { l.age = -Math.random() * 5; l.from = trees[Phaser.Math.Between(0, trees.length - 1)] }
      const t = Math.max(0, l.age)
      l.leaf.setVisible(l.age > 0).setPosition(Math.round(l.from.x + t * 9 + Math.sin(t * 4) * 4), Math.round(l.from.y - 24 + t * 8)).setSize(Math.sin(t * 6) > 0 ? 2 : 1, 1).setFillStyle(autumn.includes(l.from) ? 0xc77228 : 0x7bc96f)
    }
  }
  const lights = lightUp(scene, layer)
  const air = new Ambience(scene, lights)
  const fire = (p: Spot, every: number) => air.every(every, () => air.dot(p.x + Phaser.Math.Between(-3, 3), p.y, { vx: Phaser.Math.Between(-6, 6), vy: Phaser.Math.Between(-30, -14), sway: 6, ttl: Phaser.Math.Between(500, 1300), colors: [0xffffff, 0xf2c14e, 0xf2a541, 0xe5534b, 0x8c2727], depth: GLOW }))
  for (const p of find('C')) fire({ x: p.x, y: p.y - 10 }, 160)
  for (const p of find('A')) fire({ x: p.x + 15, y: p.y - 12 }, 420)
  const gate = find('G')[0]
  air.every(170, () => air.dot(gate.x + Phaser.Math.Between(-14, 14), gate.y - Phaser.Math.Between(4, 40), { vx: Phaser.Math.Between(-5, 5), vy: Phaser.Math.Between(-14, -4), sway: 5, ttl: 1200, colors: [0xffffff, 0x9ce8dc, 0x4fb3a9, 0x2f6e6b], depth: GLOW }))
  air.fogBank(470, 270, 150, 60, 5, 0x9ce8dc, 0.3)
  air.fogBank(0, 40, WORLD.width, 60, 6, 0x8fd3ff, 0.25)
  return { buildings, update, air, lights }
}

/** The one place where the night is made. */
function lightUp(scene: Phaser.Scene, layer: Phaser.Tilemaps.TilemapLayer | null) {
  const lights = createLighting(scene, { ambient: AMBIENT, depth: NIGHT, bloomDepth: NIGHT + 2, vignette: 0.35, bounce: 0.8 })
  for (const l of LIGHTS) lights.addLight(l)
  if (layer) {
    const colors = tileColors(scene, 'village-tiles')
    lights.setTiles({ cols: COLS, rows: ROWS, tile: TILE, opacity, albedo: (x, y) => colors[layer.getTileAt(x, y)?.index ?? 0] ?? colors[0] })
  }
  return lights
}

function ground(scene: Phaser.Scene) {
  const index = (scene.cache.json.get('village-tiles') as { tiles?: Record<string, number> } | undefined)?.tiles
  if (!index || !scene.textures.exists('village-tiles')) {
    const g = scene.add.graphics().setDepth(-10)
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) g.fillStyle(FLAT.find(([k]) => tileName(x, y).startsWith(k))![1]).fillRect(x * TILE, y * TILE, TILE, TILE)
    return null
  }
  const data = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => index[tileName(x, y)] ?? index['grass-0'] ?? 0))
  const map = scene.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE })
  const layer = map.createLayer(0, map.addTilesetImage('village-tiles', 'village-tiles', TILE, TILE, 0, 0)!, 0, 0) as Phaser.Tilemaps.TilemapLayer
  return layer.setDepth(-10).setData({ w0: index['water-0'] ?? 0, w1: index['water-1'] ?? 0 })
}
