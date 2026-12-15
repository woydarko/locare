import type Phaser from 'phaser'
import { getSettings } from '../../settings'
import { pixelText } from '../pixel-font'
import { shakeAmplitude } from './juice'

const DURATION = { kill: 70, hurt: 110, boss: 400 }

/** Camera shake that respects the shake setting (0 = none at all). */
export function shake(scene: Phaser.Scene, kind: keyof typeof DURATION) {
  const a = shakeAmplitude(kind, getSettings().shake)
  if (a > 0) scene.cameras.main.shake(DURATION[kind], a)
}

/** Small floating damage number. */
export function damageNumber(scene: Phaser.Scene, x: number, y: number, n: number) {
  const t = pixelText(scene, x, y - 12, String(n), { align: 'center' }).setDepth(50)
  scene.tweens.add({ targets: t, y: y - 22, alpha: 0, duration: 420, onComplete: () => t.destroy() })
}

/** Jagged one-pixel bolt with a bright core, gone after a blink. */
export function lightning(scene: Phaser.Scene, from: { x: number; y: number }, to: { x: number; y: number }) {
  const g = scene.add.graphics().setDepth(7)
  const n = Math.max(3, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 7))
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const jag = i === 0 || i === n ? 0 : (Math.random() - 0.5) * 9
    const a = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2
    return [from.x + ((to.x - from.x) * i) / n + Math.cos(a) * jag, from.y + ((to.y - from.y) * i) / n + Math.sin(a) * jag]
  })
  for (const [color, dy] of [[0x284b7a, 1], [0x8fd3ff, 0], [0xffffff, -1]] as const) {
    g.fillStyle(color)
    for (let i = 0; i < n; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1]
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))))
      for (let s = 0; s < steps; s++) if (dy >= 0 || (i + s) % 3 === 0) g.fillRect(Math.round(ax + ((bx - ax) * s) / steps), Math.round(ay + ((by - ay) * s) / steps) + Math.max(0, dy), 1, 1)
    }
  }
  scene.tweens.add({ targets: g, alpha: 0, delay: 70, duration: 160, ease: 'Stepped', easeParams: [4], onComplete: () => g.destroy() })
}

export function puff(scene: Phaser.Scene, x: number, y: number, anim: 'spark' | 'dust' | 'soul-wisp') {
  const s = scene.add.sprite(x, y, 'particles').play(`particles:${anim}`).setDepth(20)
  s.once('animationcomplete', () => s.destroy())
}
