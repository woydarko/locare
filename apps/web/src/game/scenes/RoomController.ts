import Phaser from 'phaser'
import { Enemy } from '../entities/Enemy'
import { tileColors, type DungeonFx, type MoodName } from '../fx/lighting-dungeon'
import type { EnemyKind } from '../logic/enemy-ai'
import { mulberry32, type RoomPlan } from '../logic/run-builder'
import { placeDecals } from '../rooms/decals'
import { ROOM_TEMPLATES } from '../rooms/templates'

// cellar.json tile indices
const TILE = { floor: [1, 1, 1, 1, 1, 1, 1, 2, 2, 4, 3], wallN: 6, wallNMoss: 7, torch: 31, wallS: 8, wallW: 9, wallE: 10, nw: 11, ne: 12, sw: 13, se: 14, pillar: 20, doorWOpen: 25, doorWLocked: 26, doorEOpen: 27, doorELocked: 28 }
const SOLID = [6, 7, 8, 9, 10, 11, 12, 13, 14, 20, 26, 28, 31]
// Each floor has its own tileset with the same 32-tile layout as cellar.json.
const TILESET: Record<string, string> = { Cellar: 'cellar', Forge: 'forge', Reliquary: 'reliquary' }
export const ROOM_ENTRY = { x: 28, y: 88 }

/** Builds one room from a template (tilemap + doors) and runs its 1-2 enemy waves. */
export class RoomController {
  enemies: Enemy[] = []
  cleared = false
  readonly layer: Phaser.Tilemaps.TilemapLayer
  private map: Phaser.Tilemaps.Tilemap
  private wave = 0
  private rng: () => number
  private colliders: Phaser.Physics.Arcade.Collider[] = []

  constructor(private scene: Phaser.Scene, readonly plan: RoomPlan, readonly floorName: string, seed: number, private fx: DungeonFx, mood: MoodName) {
    this.rng = mulberry32(seed)
    const t = ROOM_TEMPLATES[plan.template]
    const data = t.map((row, y) => [...row].map((c, x) => this.tileFor(c, x, y)))
    this.map = scene.make.tilemap({ data, tileWidth: 16, tileHeight: 16 })
    const key = TILESET[floorName] ?? 'cellar'
    const tiles = this.map.addTilesetImage(key, key, 16, 16, 0, 0)!
    this.layer = this.map.createLayer(0, tiles, 0, 0) as Phaser.Tilemaps.TilemapLayer
    this.layer.setDepth(-10).setCollision(SOLID)
    this.decorate(key, mood)
    // Its own dice: the spawn points of the waves must not depend on decoration.
    fx.decals(placeDecals(mood, (x, y) => data[y][x] === TILE.floor[0], mulberry32(seed ^ 0xdeca15)))
  }

  /** Fire, light, shadows and air of this room. Looks only: the collision map above stays as it is. */
  private decorate(key: string, mood: MoodName) {
    const { fx, map } = this
    const at = (x: number, y: number) => map.getTileAt(x, y)?.index ?? 0
    const colors = tileColors(this.scene, key)
    fx.mood(mood)
    this.scene.events.emit('room:tiles', key)
    // The north wall faces the room, so it takes light in full; other walls show their top and soak it up.
    fx.lights.setTiles({ cols: 20, rows: 11, tile: 16, opacity: (x, y) => (at(x, y) === TILE.pillar ? 0.16 : !SOLID.includes(at(x, y)) ? 0 : y === 0 ? 0.035 : 0.06), albedo: (x, y) => colors[at(x, y)] ?? [0.2, 0.2, 0.2] })
    const marks: { x: number; y: number }[] = []
    const floor: { x: number; y: number }[] = []
    map.forEachTile((t) => {
      const x = t.x * 16 + 8, y = t.y * 16 + 8
      if (t.index === TILE.torch) fx.torch(x, y, 'wall-torch', mood)
      else if (t.index === 2 || t.index === 3) marks.push({ x, y })
      if (!SOLID.includes(t.index)) floor.push({ x, y })
    })
    // Braziers stand on the south wall, out of everybody's way.
    for (const x of mood === 'Boss' ? [2, 7, 12, 17] : [6, 13]) fx.torch(x * 16 + 8, 164, 'brazier', mood)
    const spot = () => {
      const p = floor[Math.floor(Math.random() * floor.length)]
      return { x: p.x + Math.random() * 8 - 4, y: p.y + Math.random() * 8 - 4 }
    }
    fx.weather(mood, spot, marks)
  }

  private tileFor(c: string, x: number, y: number): number {
    if (c === '.') return TILE.floor[Math.floor(this.rng() * TILE.floor.length)]
    if (c === 'o') return TILE.pillar
    if (c === 'W') return TILE.doorWLocked
    if (c === 'E') return TILE.doorELocked
    if (y === 0) return x === 0 ? TILE.nw : x === 19 ? TILE.ne : x % 6 === 3 ? TILE.torch : this.rng() < 0.2 ? TILE.wallNMoss : TILE.wallN
    if (y === 10) return x === 0 ? TILE.sw : x === 19 ? TILE.se : TILE.wallS
    return x === 0 ? TILE.wallW : TILE.wallE
  }

  /** Spawns the next wave on floor tiles away from the player. Returns false when no waves are left. */
  spawnWave(player: Phaser.Math.Vector2): boolean {
    const kinds = this.plan.waves[this.wave]
    if (!kinds) return false
    this.wave++
    const t = ROOM_TEMPLATES[this.plan.template]
    const spots: { x: number; y: number }[] = []
    t.forEach((row, y) => [...row].forEach((c, x) => {
      const p = { x: x * 16 + 8, y: y * 16 + 8 }
      if (c === '.' && Phaser.Math.Distance.Between(p.x, p.y, player.x, player.y) >= 90) spots.push(p)
    }))
    for (const kind of kinds as EnemyKind[]) {
      const p = spots.splice(Math.floor(this.rng() * spots.length), 1)[0] ?? { x: 240, y: 88 }
      this.addEnemy(kind, p.x, p.y)
    }
    return true
  }

  addEnemy(kind: EnemyKind, x: number, y: number) {
    const e = new Enemy(this.scene, kind, x, y)
    this.colliders.push(this.scene.physics.add.collider(e, this.layer))
    // Enemies push each other apart instead of stacking on one tile.
    if (this.enemies.length) this.colliders.push(this.scene.physics.add.collider(e, this.enemies.filter((o) => o.active)))
    this.enemies.push(e)
    this.fx.enemy(e)
  }

  /** Call every frame after kills; returns 'wave' when a new wave spawned, 'cleared' once when the room is done. */
  progress(player: Phaser.Math.Vector2): 'wave' | 'cleared' | null {
    this.enemies = this.enemies.filter((e) => e.active)
    if (this.cleared || this.enemies.length > 0) return null
    if (this.spawnWave(player)) return 'wave'
    this.cleared = true
    this.map.putTileAt(TILE.doorEOpen, 19, 5)
    this.layer.setCollision(SOLID)
    this.fx.openDoor(this.layer.tileset[0].image!.key, TILE.doorELocked, 19 * 16, 5 * 16)
    return 'cleared'
  }

  destroy() {
    for (const c of this.colliders) c.destroy()
    for (const e of this.enemies) e.destroy()
    this.fx.clearRoom()
    this.map.destroy()
  }
}
