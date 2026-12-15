export const GAME_WIDTH = 320
export const GAME_HEIGHT = 180

/** Menu font size (10 font pixels per em) that makes one font pixel a whole number of device pixels; 16 to 20 px on common screens. */
export const menuFontSize = (dpr: number) => (Math.ceil(1.6 * dpr - 0.01) / dpr) * 10
