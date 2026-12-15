import type Phaser from 'phaser'

/** Plain shapes that stand in for village art that did not load: [width, height, colour]. */
const STAND_IN: Record<string, [number, number, number]> = {
  'dungeon-gate-0': [64, 56, 0x2f6e6b], armory: [72, 60, 0x6d6882], 'stall-0': [48, 44, 0x8c2727], 'tinker-hut': [48, 48, 0x284b7a],
  'house-a': [56, 48, 0x8f4b22], 'house-b': [56, 48, 0x8f4b22], 'tree-a': [32, 40, 0x274d32], 'tree-b': [32, 40, 0x274d32],
}

/** Texture and frame for a sprite. A frame that is not there becomes a plain box, so missing art never breaks the village. */
export function art(scene: Phaser.Scene, atlas: string, frame: string): [string, string?] {
  if (scene.textures.exists(atlas) && scene.textures.get(atlas).has(frame)) return [atlas, frame]
  const key = `stand-in-${frame}`
  if (!scene.textures.exists(key)) {
    const [w, h, color] = STAND_IN[frame] ?? [14, 14, 0xa79f8f]
    const t = scene.textures.createCanvas(key, w, h)!
    t.context.fillStyle = '#0b0a0f'
    t.context.fillRect(0, 0, w, h)
    t.context.fillStyle = `#${color.toString(16).padStart(6, '0')}`
    t.context.fillRect(1, 1, w - 2, h - 2)
    t.refresh()
  }
  return [key]
}

/** Plays an animation made by BootScene, or keeps the still frame when its art is missing. */
export function animate(sprite: Phaser.GameObjects.Sprite, key: string, calm = false) {
  if (!sprite.scene.anims.exists(key)) return sprite
  sprite.play(key, true)
  sprite.anims.timeScale = calm ? 0.35 : 1
  return sprite
}
