import type Phaser from 'phaser'
import { GAME_HEIGHT, GAME_WIDTH } from './scale'

/** Game pixels kept free above and below the arena for the HUD. */
export const HUD_BAR = 16

export type View = { zoom: number; width: number; height: number; left: number; top: number; right: number; bottom: number }

/** Canvas that fills the window at a whole number of device pixels per game pixel. Edges are in arena coordinates (arena: 0..320 x 0..180). */
export function computeView(windowW: number, windowH: number, dpr = 1): View {
  const w = windowW * dpr
  const h = windowH * dpr
  const k = Math.max(1, Math.floor(Math.min(w / GAME_WIDTH, h / (GAME_HEIGHT + 2 * HUD_BAR))))
  const width = Math.ceil(w / k)
  const height = Math.ceil(h / k)
  const left = -Math.floor((width - GAME_WIDTH) / 2)
  const top = -Math.floor((height - GAME_HEIGHT) / 2)
  return { zoom: k / dpr, width, height, left, top, right: left + width, bottom: top + height }
}

/** The current view. GameRoot updates it on every resize, before scenes get the resize event. */
export const view: View = { ...computeView(GAME_WIDTH, GAME_HEIGHT + 2 * HUD_BAR) }

/** Keeps the arena in the middle of the window for a scene that draws in arena coordinates. `onResize` places things that hang on the window edges. */
export function fitArena(scene: Phaser.Scene, onResize?: () => void) {
  const fit = () => {
    scene.cameras.main.setSize(view.width, view.height).setScroll(view.left, view.top)
    onResize?.()
  }
  fit()
  scene.scale.on('resize', fit)
  scene.events.once('shutdown', () => scene.scale.off('resize', fit))
}
