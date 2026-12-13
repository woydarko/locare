import type Phaser from 'phaser'
import { getSettings } from '../../settings'
import { shakeAmplitude } from './juice'

const DURATION = { kill: 70, hurt: 110, boss: 400 }

/** Camera shake that respects the shake setting (0 = none at all). */
export function shake(scene: Phaser.Scene, kind: keyof typeof DURATION) {
  const a = shakeAmplitude(kind, getSettings().shake)
  if (a > 0) scene.cameras.main.shake(DURATION[kind], a)
}

/** Small floating damage number. */
export function damageNumber(scene: Phaser.Scene, x: number, y: number, n: number) {
  const t = scene.add.text(x, y - 8, String(n), { fontFamily: 'monospace', fontSize: '8px', color: '#F2E9D8', stroke: '#0B0A0F', strokeThickness: 2 }).setOrigin(0.5).setDepth(50)
  scene.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 420, onComplete: () => t.destroy() })
}

export function puff(scene: Phaser.Scene, x: number, y: number, anim: 'spark' | 'dust' | 'soul-wisp') {
  const s = scene.add.sprite(x, y, 'particles').play(`particles:${anim}`).setDepth(20)
  s.once('animationcomplete', () => s.destroy())
}
