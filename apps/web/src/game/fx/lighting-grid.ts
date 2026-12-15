/** Light cell size in game pixels. The shader turns the soft cells into pixel-sharp bands. */
export const CELL = 4
/** Brightest storable light (1 = the art's own colours). */
export const LIGHT_MAX = 4

export type Rgb = readonly [number, number, number]
/** What blocks and colours the light: one entry per tile. Outside this grid light passes freely. */
export type LightMapTiles = { cols: number; rows: number; tile: number; opacity: (x: number, y: number) => number; albedo: (x: number, y: number) => Rgb }
/** How much of a light reaches each cell; only changes when the light moves. */
export type Reach = { x0: number; y0: number; w: number; h: number; amount: Float32Array }

export const toRgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]

/** Share of light that survives the straight way between two points (world pixels). The tile the light hangs in never blocks it. */
export function transmit(t: LightMapTiles | null, x0: number, y0: number, x1: number, y1: number): number {
  if (!t) return 1
  const dx = x1 - x0, dy = y1 - y0
  const length = Math.sqrt(dx * dx + dy * dy) // Math.hypot is many times slower, and this runs per cell
  if (length < 0.001) return 1
  let tx = Math.floor(x0 / t.tile), ty = Math.floor(y0 / t.tile)
  const homeX = tx, homeY = ty
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1
  const perX = dx === 0 ? Infinity : t.tile / Math.abs(dx), perY = dy === 0 ? Infinity : t.tile / Math.abs(dy)
  let nextX = dx === 0 ? Infinity : ((tx + (dx > 0 ? 1 : 0)) * t.tile - x0) / dx
  let nextY = dy === 0 ? Infinity : ((ty + (dy > 0 ? 1 : 0)) * t.tile - y0) / dy
  let at = 0, blocked = 0
  while (at < 1) {
    const to = Math.min(1, nextX, nextY)
    if (tx >= 0 && ty >= 0 && tx < t.cols && ty < t.rows && (tx !== homeX || ty !== homeY)) blocked += (to - at) * length * t.opacity(tx, ty)
    if (blocked > 4) return 0
    at = to
    if (nextX <= nextY) { tx += stepX; nextX += perX } else { ty += stepY; nextY += perY }
  }
  return Math.exp(-blocked)
}

/** Soft round falloff: 1 at the light, 0 at `radius`. */
export const falloff = (distance: number, radius: number) => {
  const u = Math.min(1, (distance / radius) ** 2)
  return (1 - u) ** 2 / (1 + 2.5 * u)
}

export function computeReach(t: LightMapTiles | null, x: number, y: number, radius: number, out?: Reach): Reach {
  const x0 = Math.floor((x - radius) / CELL), y0 = Math.floor((y - radius) / CELL)
  const w = Math.floor((x + radius) / CELL) - x0 + 1, h = Math.floor((y + radius) / CELL) - y0 + 1
  const amount = out && out.amount.length >= w * h ? out.amount : new Float32Array(w * h)
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) {
    const cx = (x0 + k + 0.5) * CELL, cy = (y0 + j + 0.5) * CELL
    const f = falloff(Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y)), radius)
    amount[i] = f > 0.004 ? f * transmit(t, x, y, cx, cy) : 0
  }
  return { x0, y0, w, h, amount }
}

/** 0.55..1 (for strength 1): a slow sway, a fast shiver and a rare dip. Only the sway is left when motion is reduced. */
export function flicker(timeMs: number, phase: number, strength: number, calm = false): number {
  const s = timeMs / 1000
  const sway = 0.5 + 0.5 * Math.sin(s * 2.3 + phase * 7.1)
  if (calm) return 1 - strength * 0.12 * sway
  const shiver = 0.5 + 0.5 * Math.sin(s * 13.7 + phase * 3.3) * Math.sin(s * 7.9 + phase * 11)
  const dip = Math.max(0, Math.sin(s * 1.1 + phase * 5) * Math.sin(s * 3.7 + phase) - 0.72) * 1.4
  return 1 - strength * Math.min(0.45, 0.16 * sway + 0.16 * shiver + dip)
}

/** The light of one screen on 4 px cells: direct light, its coloured bounce and the glow around flames. */
export class LightGrid {
  x0 = 0
  y0 = 0
  w = 0
  h = 0
  /** Encoded for the shader: rgb = sqrt(light / LIGHT_MAX), a = sqrt(glow). */
  bytes = new Uint8Array(0)
  private light = new Float32Array(0)
  private bounce = new Float32Array(0)
  private temp = new Float32Array(0)
  private glow = new Float32Array(0)
  private albedo = new Float32Array(0)
  private row = new Float32Array(0)

  /** Moves or resizes the window onto the world, in cells. Returns true when the size changed. */
  frame(x0: number, y0: number, w: number, h: number, tiles: LightMapTiles | null, outside: Rgb): boolean {
    const resized = w !== this.w || h !== this.h
    if (!resized && x0 === this.x0 && y0 === this.y0) return false
    Object.assign(this, { x0, y0, w, h })
    if (resized) {
      for (const k of ['light', 'bounce', 'temp', 'albedo'] as const) this[k] = new Float32Array(w * h * 3)
      this.glow = new Float32Array(w * h)
      this.row = new Float32Array((w + 1) * 3)
      this.bytes = new Uint8Array(w * h * 4)
    } else this.bounce.fill(0)
    this.paintAlbedo(tiles, outside)
    return resized
  }

  paintAlbedo(tiles: LightMapTiles | null, outside: Rgb) {
    for (let j = 0, i = 0; j < this.h; j++) for (let k = 0; k < this.w; k++, i += 3) {
      const tx = tiles ? Math.floor(((this.x0 + k + 0.5) * CELL) / tiles.tile) : -1
      const ty = tiles ? Math.floor(((this.y0 + j + 0.5) * CELL) / tiles.tile) : -1
      const c = tiles && tx >= 0 && ty >= 0 && tx < tiles.cols && ty < tiles.rows ? tiles.albedo(tx, ty) : outside
      this.albedo[i] = c[0]; this.albedo[i + 1] = c[1]; this.albedo[i + 2] = c[2]
    }
  }

  clear() { this.light.fill(0); this.glow.fill(0) }

  add(r: Reach, color: Rgb, strength: number, glow: number) {
    const kFrom = Math.max(0, this.x0 - r.x0), kTo = Math.min(r.w, this.x0 + this.w - r.x0)
    const jFrom = Math.max(0, this.y0 - r.y0), jTo = Math.min(r.h, this.y0 + this.h - r.y0)
    const cr = color[0] * strength, cg = color[1] * strength, cb = color[2] * strength
    for (let j = jFrom; j < jTo; j++) {
      let from = j * r.w + kFrom
      let to = (j + r.y0 - this.y0) * this.w + kFrom + r.x0 - this.x0
      for (let k = kFrom; k < kTo; k++, from++, to++) {
        const a = r.amount[from]
        if (a === 0) continue
        this.light[to * 3] += a * cr; this.light[to * 3 + 1] += a * cg; this.light[to * 3 + 2] += a * cb
        this.glow[to] += a * a * glow
      }
    }
  }

  /**
   * Coloured bounce: lit cells take the colour of their tile and bleed into their neighbours.
   * Each frame starts from the bounce of the last one, so light keeps bouncing further at the price of one blur.
   * It is soft anyway, so it runs on blocks of 2x2 cells.
   */
  finish(ambient: Rgb, gain: number) {
    const { light, bounce, temp, albedo, glow, bytes, w, h, row } = this
    const bw = Math.ceil(w / 2), bh = Math.ceil(h / 2)
    temp.fill(0)
    for (let j = 0, i = 0; j < h; j++) {
      const top = (j >> 1) * bw
      for (let k = 0; k < w; k++, i += 3) {
        const o = (top + (k >> 1)) * 3
        temp[o] += light[i] * albedo[i]; temp[o + 1] += light[i + 1] * albedo[i + 1]; temp[o + 2] += light[i + 2] * albedo[i + 2]
      }
    }
    for (let j = 0, o = 0; j < bh; j++) for (let k = 0; k < bw; k++, o += 3) {
      const i = (j * 2 * w + k * 2) * 3
      for (let c = 0; c < 3; c++) temp[o + c] = temp[o + c] * 0.25 + bounce[o + c] * 0.75 * albedo[i + c]
    }
    blur(temp, bounce, bw, bh, 2, row)
    blur(bounce, temp, bw, bh, 1, row)
    this.bounce = temp
    this.temp = bounce
    const scale = (255 * 255) / LIGHT_MAX
    for (let j = 0, i = 0, o = 0; j < h; j++) {
      // Blend the blocks back to cells: three quarters of the own block, one quarter of the nearest other one.
      const own = (j >> 1) * bw * 3, other = Math.max(0, Math.min(bh - 1, (j >> 1) + (j & 1 ? 1 : -1))) * bw * 3
      for (let k = 0; k < bw * 3; k++) row[k] = (temp[own + k] * 0.75 + temp[other + k] * 0.25) * gain
      for (let k = 0; k < w; k++, o += 4) {
        const a = (k >> 1) * 3, b = Math.max(0, Math.min(bw - 1, (k >> 1) + (k & 1 ? 1 : -1))) * 3
        for (let c = 0; c < 3; c++, i++) {
          const v = light[i] + row[a + c] * 0.75 + row[b + c] * 0.25 + ambient[c]
          light[i] = v
          bytes[o + c] = v < LIGHT_MAX ? Math.sqrt(v * scale) : 255
        }
        const g = glow[j * w + k]
        bytes[o + 3] = g < 1 ? Math.sqrt(g * 65025) : 255
      }
    }
  }

  /** Light at a world point after finish(), smoothed between cells. Writes into `out`. */
  sample(x: number, y: number, out: number[]): number[] {
    const fx = Math.max(0, Math.min(this.w - 1.001, x / CELL - 0.5 - this.x0)), fy = Math.max(0, Math.min(this.h - 1.001, y / CELL - 0.5 - this.y0))
    const k = Math.floor(fx), j = Math.floor(fy), u = fx - k, v = fy - j
    const a = (j * this.w + k) * 3, b = a + this.w * 3
    for (let c = 0; c < 3; c++) out[c] = (this.light[a + c] * (1 - u) + this.light[a + 3 + c] * u) * (1 - v) + (this.light[b + c] * (1 - u) + this.light[b + 3 + c] * u) * v
    return out
  }
}

/** Box blur of rgb cells, rows then columns, with running sums: a wide radius costs the same as a small one. Edges fade out. */
function blur(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, sums: Float32Array) {
  const size = r * 2 + 1, step = w * 3, reach = r * 3
  for (let j = 0; j < h; j++) {
    const from = j * step, to = from + step
    for (let c = from; c < from + 3; c++) {
      let sum = 0
      for (let i = c; i < Math.min(to, c + reach); i += 3) sum += src[i]
      for (let i = c; i < to; i += 3) {
        if (i + reach < to) sum += src[i + reach]
        if (i - reach - 3 >= from) sum -= src[i - reach - 3]
        dst[i] = sum / size
      }
    }
  }
  // Columns, one whole row at a time (src is free to hold a copy now).
  src.set(dst.subarray(0, h * step))
  sums.fill(0)
  for (let j = 0; j < r; j++) for (let i = 0; i < step; i++) sums[i] += src[j * step + i]
  for (let j = 0; j < h; j++) {
    const add = (j + r) * step, drop = (j - r - 1) * step, at = j * step
    if (j + r < h) for (let i = 0; i < step; i++) sums[i] += src[add + i]
    if (j - r - 1 >= 0) for (let i = 0; i < step; i++) sums[i] -= src[drop + i]
    for (let i = 0; i < step; i++) dst[at + i] = sums[i] / size
  }
}
