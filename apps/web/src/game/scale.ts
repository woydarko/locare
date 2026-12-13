export const GAME_WIDTH = 320
export const GAME_HEIGHT = 180

/** Largest integer k with 320k <= w and 180k <= h (pixel-perfect scaling), minimum 1. */
export function computeScale(viewportW: number, viewportH: number): number {
  return Math.max(1, Math.min(Math.floor(viewportW / GAME_WIDTH), Math.floor(viewportH / GAME_HEIGHT)))
}
