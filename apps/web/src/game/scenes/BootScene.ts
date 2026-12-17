import Phaser from 'phaser'
import { preloadAudio } from '../audio/sound'
import { registerPixelFont } from '../pixel-font'

const ATLASES = ['sprites/vault-warden', 'sprites/player', 'sprites/moss-crawler', 'sprites/lantern-wisp', 'sprites/rust-hound', 'sprites/shield-golem', 'sprites/ember-bat', 'vfx/projectiles', 'vfx/telegraphs', 'vfx/particles', 'vfx/gear-fx', 'vfx/props', 'ui/heart', 'ui/keycaps', 'ui/icons', 'ui/coin', 'ui/logo-glint', 'village/buildings', 'village/npcs', 'village/decals']
const FPS: Record<string, number> = { telegraph: 12, dash: 16, lunge: 14, slam: 10, roll: 16, death: 8, hurt: 12 }
/** Gear effects hit fast and leave fast; what stays on screen loops slowly. */
const GEAR_FPS: Record<string, number> = { 'vault-arc': 26, 'vault-heavy': 26, 'spear-streak': 26, 'spear-charge': 20, 'storm-strike': 22, 'storm-burst': 20, 'keris-cut': 30, 'ember-burst': 20, flame: 12, 'flame-out': 9, 'ward-raise': 30, 'ward-burst': 18, 'wind-streak': 18, 'wind-burst': 18, 'echo-ring': 14, 'echo-mark': 10 }
const GEAR_LOOP = ['held-ember-keris', 'held-lantern', 'flame', 'feather', 'sandal-wing', 'echo-mark']

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot') }
  preload() {
    for (const id of ['vault-blade', 'storm-spear', 'ember-keris', 'rattan-ward', 'wind-sandals', 'lantern-of-echoes']) this.load.image(`gear-${id}`, `/assets/gear/${id}.png`)
    for (const a of ATLASES) this.load.atlas(a.split('/')[1], `/assets/${a}.png`, `/assets/${a}.json`)
    this.load.atlas('village-props', '/assets/village/props.png', '/assets/village/props.json') // 'props' is the dungeon's
    this.load.image('village-tiles', '/assets/village/tiles.png')
    this.load.json('village-tiles', '/assets/village/tiles.json')
    for (const t of ['cellar', 'forge', 'reliquary']) this.load.spritesheet(t, `/assets/tiles/${t}.png`, { frameWidth: 16, frameHeight: 16 })
    this.load.image('map-paper', '/assets/ui/kit/paper.png')
    this.load.image('logo', '/assets/ui/logo-locare.png')
    preloadAudio(this)
  }
  create() {
    registerPixelFont(this)
    // One animation per frame prefix: "<atlas>:<prefix>" (e.g. "moss-crawler:walk").
    for (const key of [...ATLASES.map((a) => a.split('/')[1]), 'village-props']) {
      const names = this.textures.get(key).getFrameNames()
      const prefixes = new Set(names.filter((n) => /-\d+$/.test(n)).map((n) => n.replace(/-\d+$/, '')))
      for (const p of prefixes) {
        const frames = names.filter((n) => n.replace(/-\d+$/, '') === p && /-\d+$/.test(n)).sort((x, y) => Number(x.split('-').pop()) - Number(y.split('-').pop()))
        const once = ['death', 'slam', 'cast', 'lunge', 'dash'].includes(p) || (key === 'gear-fx' && !GEAR_LOOP.includes(p)) || p === 'spark' || p === 'soul-wisp' || p === 'dust'
        this.anims.create({ key: `${key}:${p}`, frames: frames.map((frame) => ({ key, frame })), frameRate: (key === 'gear-fx' ? GEAR_FPS[p] : FPS[p]) ?? (key === 'npcs' && p.endsWith('-idle') ? 4 : 8), repeat: once ? 0 : -1 })
      }
    }
    this.scene.start('Title')
  }
}
