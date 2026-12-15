export const GAME_WIDTH = 320
export const GAME_HEIGHT = 180

/** Menu font size (10 font pixels per em) that makes one font pixel a whole number of device pixels; 16 to 20 px on common screens. */
export const menuFontSize = (dpr: number) => (Math.ceil(1.6 * dpr - 0.01) / dpr) * 10

/** CSS zoom that makes one game pixel a whole number of device pixels (largest that fits, minimum 1), also at 125% or 150% Windows scaling. */
export function computeScale(viewportW: number, viewportH: number, dpr = 1): number {
  return Math.max(1, Math.floor(Math.min((viewportW * dpr) / GAME_WIDTH, (viewportH * dpr) / GAME_HEIGHT))) / dpr
}
