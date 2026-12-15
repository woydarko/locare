import Phaser from 'phaser'
import { getSettings } from '../../settings'
import { CELL, computeReach, flicker, LIGHT_MAX, LightGrid, toRgb, type LightMapTiles, type Reach, type Rgb } from './lighting-grid'

/**
 * Pixel-art lighting for a whole scene.
 *
 *   const lights = createLighting(this, { ambient: 0x2a3350 })
 *   const torch = lights.addLight({ x: 56, y: 18, radius: 110, color: 0xffa040, intensity: 1.6, flicker: 1 })
 *   lights.lit(player, 0.7)                       // a character takes the light of its place, never darker than 0.7
 *   lights.everyFrame((add) => add({ x: npc.x, y: npc.y, radius: 40, color: 0xffd9a0, intensity: 0.6 }))
 *   lights.flash(x, y, 0x8fd3ff, 60, 200)         // short burst; gentle when the player turned flashes off
 *   lights.setAmbient(0x3a1010, 800)              // day to dusk, phase changes
 *   torch.intensity = 0; torch.destroy()          // handles stay live: change x, y, color, radius, intensity any time
 *
 * Draw order decides what is lit. Everything below `depth` (default -5: floor, walls, houses, decoration) is relit per pixel,
 * with shadows, coloured bounce, bands and dithering. Everything above it keeps its own colours, so flames, projectiles,
 * markers and pickups glow in the dark; characters above it take the light through `lit()`. A bloom is added at `bloomDepth`,
 * by default right above the lit layer and below the characters, so strong light never washes them out.
 * Text belongs in its own scene. Nothing has to be cleaned up: the lights end with the scene.
 *
 * `setTiles()` says which tiles cast shadows and what colour they bounce. `refresh()` after moving a light is not needed.
 * Without WebGL the same object does nothing and the scene stays unlit.
 */
export type LightOptions = {
  x: number; y: number; radius: number; color: number
  /** 1 shows the art in its own colours at the light; 1.5 to 2 is a torch. */
  intensity: number
  /** 0 steady, 1 a torch. */
  flicker?: number
  /** Bloom right around the light, 0 to 1. Default 0.5. */
  glow?: number
  /** Cast shadows. Default true; switch it off for small, short-lived lights. */
  shadows?: boolean
}
export type LightHandle = Required<LightOptions> & { destroy: () => void }
type Lit = Phaser.GameObjects.GameObject & { x: number; y: number; tintTopLeft: number; tintTopRight: number; tintBottomLeft: number; tintBottomRight: number; tintMode: number }
export type Lighting = {
  readonly active: boolean
  addLight: (o: LightOptions) => LightHandle
  flash: (x: number, y: number, color: number, radius: number, ms: number, intensity?: number) => void
  setAmbient: (color: number, ms?: number) => void
  /** Changes the look while the scene runs, for example per room. */
  configure: (c: Partial<Omit<LightingConfig, 'ambient' | 'depth' | 'bloomDepth'>>) => void
  /** Walls that block light and surfaces that colour it. Positions are world tiles from 0,0. */
  setTiles: (tiles: LightMapTiles | null) => void
  /** Keeps a character in the light of its place. `min` (0 to 1) is how bright it stays in the darkest corner. */
  lit: (target: Lit, min?: number) => void
  /** Called before each frame; lights added through `add` live for that frame only. */
  everyFrame: (fn: (add: (o: LightOptions) => void, now: number) => void) => void
  /** Light at a world point, 0 to 4 per channel. Reuses one array. */
  sampleLight: (x: number, y: number) => readonly number[]
  /** Share of the frame budget spent on the light grid, smoothed, in ms. */
  readonly cpuMs: number
  destroy: () => void
}
export type LightingConfig = {
  ambient: number
  /** Colour the surroundings outside the tiles bounce. */
  outside?: number
  depth?: number
  bloomDepth?: number
  /** Strength of the bounce light. Default 1.4. */
  bounce?: number
  /** Darkening towards the window edges, 0 to 1. Default 0.5. */
  vignette?: number
  /** Heat shimmer of the lit layer, 0 to 1. Off when motion is reduced. */
  shimmer?: number
}

const PAD = 3 // cells around the view, so a shaking camera never shows an edge
const SHADER = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uLight;
uniform sampler2D uScene;
uniform vec2 uSize;
uniform vec2 uOrigin;
uniform vec2 uScreen;
uniform float uBloom;
uniform float uVignette;
uniform float uShimmer;
uniform float uTime;
varying vec2 outTexCoord;

// Bayer 4x4 without arrays (WebGL 1).
float bayer2(vec2 p) { p = mod(floor(p), 2.0); return mod(3.0 * p.x + 2.0 * p.y, 4.0); }
float bayer(vec2 p) { return (4.0 * bayer2(p) + bayer2(p * 0.5) + 0.5) / 16.0; }
// Flat steps with a dithered seam between them.
float bands(float v, float n, float d) { float s = v * n; return (floor(s) + step(d, smoothstep(0.22, 0.78, fract(s)))) / n; }

void main ()
{
  vec2 px = floor(outTexCoord * uSize);
  float d = bayer(px + uOrigin);
  vec4 cell = texture2D(uLight, (px + 0.5) / uSize);
  vec3 light = cell.rgb * cell.rgb * ${LIGHT_MAX.toFixed(1)};
  float level = max(light.r, max(light.g, light.b));
  if (uBloom > 0.5) {
    float glow = bands(min(1.0, cell.a), 6.0, d);
    float haze = bands(min(1.0, level * 0.35), 7.0, d);
    vec3 hue = light / max(level, 0.001);
    gl_FragColor = vec4(hue * hue * (glow * glow * 0.42 + haze * 0.075), 0.0);
    return;
  }
  vec2 at = gl_FragCoord.xy;
  if (uShimmer > 0.0 && sin(px.y * 0.9 - uTime * 9.0) * sin(px.x * 0.045 + px.y * 0.02 + uTime * 1.7) * uShimmer * smoothstep(0.5, 1.3, level) > 0.62) at.x += 1.0;
  vec3 scene = texture2D(uScene, at / uScreen).rgb;
  // Edges that face the light catch it: compare with the pixel one step towards the brighter side.
  vec2 c = vec2(${(CELL * 1.5).toFixed(1)}) / uSize;
  vec2 uv = (px + 0.5) / uSize;
  vec2 slope = vec2(texture2D(uLight, uv + vec2(c.x, 0.0)).g - texture2D(uLight, uv - vec2(c.x, 0.0)).g, texture2D(uLight, uv + vec2(0.0, c.y)).g - texture2D(uLight, uv - vec2(0.0, c.y)).g);
  vec2 dir = abs(slope.x) > abs(slope.y) ? vec2(sign(slope.x), 0.0) : vec2(0.0, -sign(slope.y));
  vec3 towards = texture2D(uScene, (at + dir) / uScreen).rgb;
  float rim = dot(scene - towards, vec3(0.5, 0.8, 0.5)) * min(1.0, length(slope) * 9.0);
  float step1 = bands(sqrt(level), 9.0, d);
  vec3 q = light * (step1 * step1 / max(level, 0.001));
  vec2 edge = (px / uSize - 0.5) * 2.0;
  float shade = 1.0 - uVignette * bands(smoothstep(0.75, 1.7, dot(edge, edge)), 6.0, d);
  vec3 lit = (scene * (1.0 + clamp(rim * 3.0, -0.25, 0.8)) + 0.012) * q;
  // Soft shoulder: bright stone near a torch keeps its pattern instead of burning out.
  lit /= 1.0 + max(0.0, max(lit.r, max(lit.g, lit.b)) - 0.55) * 0.75;
  gl_FragColor = vec4(lit * shade, 1.0);
}
`

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let nextId = 0

const NONE: Lighting = {
  active: false, cpuMs: 0,
  addLight: (o) => ({ flicker: 0, glow: 0.5, shadows: true, ...o, destroy: () => undefined }),
  flash: () => undefined, setAmbient: () => undefined, configure: () => undefined, setTiles: () => undefined, lit: () => undefined, everyFrame: () => undefined,
  sampleLight: () => [1, 1, 1], destroy: () => undefined,
}

export function createLighting(scene: Phaser.Scene, config: LightingConfig): Lighting {
  if (scene.sys.renderer.type !== Phaser.WEBGL) return NONE
  try {
    return new PixelLighting(scene, config)
  } catch (e) {
    console.warn('Lighting is off:', e)
    scene.cameras.main.setForceComposite(false)
    return NONE
  }
}

type Source = LightHandle & { phase: number; reach: [Reach, Reach] | null; key: string }
type Flash = { x: number; y: number; color: Rgb; radius: number; until: number; ms: number; intensity: number }

class PixelLighting implements Lighting {
  readonly active = true
  cpuMs = 0
  private grid = new LightGrid()
  private sources = new Set<Source>()
  private flashes: Flash[] = []
  private actors = new Map<Lit, { min: number; base: number; last: number[] }>()
  private callbacks: ((add: (o: LightOptions) => void, now: number) => void)[] = []
  private tiles: LightMapTiles | null = null
  private ambient: Rgb
  private ambientFrom: Rgb
  private ambientTo: Rgb
  private ambientAt = 0
  private ambientMs = 0
  private now = 0
  private drawnAt = 0
  private calm = calm()
  private gl: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper
  private lightTexture: Phaser.Textures.Texture
  private capture: Phaser.GameObjects.CaptureFrame
  private quads: Phaser.GameObjects.Shader[]
  private scratch: Reach = { x0: 0, y0: 0, w: 0, h: 0, amount: new Float32Array(4096) }
  private probe = [0, 0, 0]
  private renderer: Phaser.Renderer.WebGL.WebGLRenderer

  constructor(private scene: Phaser.Scene, private config: LightingConfig) {
    const renderer = scene.sys.renderer as Phaser.Renderer.WebGL.WebGLRenderer
    this.renderer = renderer
    this.ambient = this.ambientFrom = this.ambientTo = toRgb(config.ambient)
    const key = `light-${nextId++}`
    const g = renderer.gl
    this.gl = renderer.createTexture2D(0, g.LINEAR, g.LINEAR, g.CLAMP_TO_EDGE, g.CLAMP_TO_EDGE, g.RGBA, new Uint8Array(4) as unknown as object, 1, 1, false, false, false)
    this.lightTexture = scene.textures.addGLTexture(key, this.gl)!
    scene.cameras.main.setForceComposite(true) // a capture needs a framebuffer
    const depth = config.depth ?? -5
    this.capture = scene.add.captureFrame(`${key}-scene`).setDepth(depth)
    this.quads = [depth, config.bloomDepth ?? depth + 1.5].map((d, bloom) => {
      const quad = scene.add.shader({
        name: 'PixelLight', fragmentSource: SHADER,
        setupUniforms: (set: (name: string, value: unknown) => void, ctx: Phaser.Renderer.WebGL.DrawingContext) => {
          set('uLight', 0)
          set('uScene', 1)
          set('uSize', [this.grid.w * CELL, this.grid.h * CELL])
          set('uOrigin', [((this.grid.x0 * CELL) % 4) + 4, ((this.grid.y0 * CELL) % 4) + 4])
          set('uScreen', [ctx.width, ctx.height])
          set('uBloom', bloom)
          set('uVignette', this.config.vignette ?? 0.5)
          set('uShimmer', this.calm ? 0 : (this.config.shimmer ?? 0))
          set('uTime', (this.now / 1000) % 1000)
        },
      }, 0, 0, 8, 8, [this.lightTexture, this.capture.captureTexture]).setOrigin(0).setDepth(d)
      // Texture row 0 is the top of the world, so the quad must not flip it.
      quad.setTextureCoordinates(0, 0, 1, 0, 0, 1, 1, 1)
      if (bloom) quad.setBlendMode(Phaser.BlendModes.ADD)
      return quad
    })
    scene.events.on('prerender', this.update, this)
    scene.events.once('shutdown', this.destroy, this)
  }

  addLight(o: LightOptions): LightHandle {
    const s: Source = { flicker: 0, glow: 0.5, shadows: true, ...o, phase: this.sources.size * 1.618 + o.x * 0.013, reach: null, key: '', destroy: () => void this.sources.delete(s) }
    this.sources.add(s)
    return s
  }

  flash(x: number, y: number, color: number, radius: number, ms: number, intensity = 1.4) {
    this.flashes.push({ x, y, radius, ms, color: toRgb(color), until: this.now + ms, intensity: getSettings().flashes ? intensity : Math.min(0.4, intensity * 0.3) })
  }

  setAmbient(color: number, ms = 0) {
    this.ambientFrom = this.ambient
    this.ambientTo = toRgb(color)
    this.ambientAt = this.now
    this.ambientMs = ms
    if (!ms) this.ambient = this.ambientTo
  }

  setTiles(tiles: LightMapTiles | null) {
    if (tiles) {
      // A copy: the map behind these functions may be destroyed before the next one arrives.
      const { cols, rows, opacity, albedo } = tiles
      const cells = Array.from({ length: cols * rows }, (_, i) => [opacity(i % cols, Math.floor(i / cols)), albedo(i % cols, Math.floor(i / cols))] as const)
      tiles = { ...tiles, opacity: (x, y) => cells[y * cols + x][0], albedo: (x, y) => cells[y * cols + x][1] }
    }
    this.tiles = tiles
    this.drawnAt = 0
    for (const s of this.sources) s.key = ''
    this.grid.paintAlbedo(tiles, toRgb(this.config.outside ?? 0x30303c))
  }

  lit(target: Lit, min = 0.6) {
    this.actors.set(target, { min, base: target.tintTopLeft, last: [] })
    target.once('destroy', () => this.actors.delete(target))
  }

  everyFrame(fn: (add: (o: LightOptions) => void, now: number) => void) { this.callbacks.push(fn) }

  configure(c: Partial<Omit<LightingConfig, 'ambient' | 'depth' | 'bloomDepth'>>) { this.config = { ...this.config, ...c }; this.grid.paintAlbedo(this.tiles, toRgb(this.config.outside ?? 0x30303c)) }

  sampleLight(x: number, y: number) { return this.grid.sample(x, y, this.probe) }

  /** Sprites take their light every frame; the grid itself is worked out at most every 20 ms, which the eye cannot tell apart. */
  private update() {
    const started = performance.now()
    if (started - this.drawnAt >= 20) { this.drawnAt = started; this.relight() }
    for (const [a, look] of this.actors) this.tint(a, look)
    this.cpuMs += (performance.now() - started - this.cpuMs) * 0.05
  }

  private relight() {
    const now = (this.now = this.scene.time.now)
    const cam = this.scene.cameras.main
    const x0 = Math.floor(cam.scrollX / CELL) - PAD, y0 = Math.floor(cam.scrollY / CELL) - PAD
    const grid = this.grid
    grid.frame(x0, y0, Math.ceil(cam.width / CELL) + PAD * 2 + 1, Math.ceil(cam.height / CELL) + PAD * 2 + 1, this.tiles, toRgb(this.config.outside ?? 0x30303c))
    if (this.ambient !== this.ambientTo) {
      const t = Math.min(1, (now - this.ambientAt) / this.ambientMs)
      this.ambient = t === 1 ? this.ambientTo : [0, 1, 2].map((i) => this.ambientFrom[i] + (this.ambientTo[i] - this.ambientFrom[i]) * t) as unknown as Rgb
    }
    grid.clear()
    for (const s of this.sources) if (s.intensity > 0) this.shine(s, now)
    for (const fn of this.callbacks) fn((o) => this.spot(o.x, o.y, o.radius, toRgb(o.color), o.intensity, o.glow ?? 0.5, o.shadows ?? true), now)
    this.flashes = this.flashes.filter((f) => f.until > now)
    for (const f of this.flashes) {
      const left = (f.until - now) / f.ms
      this.spot(f.x, f.y, f.radius, f.color, f.intensity * left * left, 0.5 * left * left, false)
    }
    grid.finish(this.ambient, this.config.bounce ?? 1.4)
    const g = this.renderer.gl
    this.gl.update(grid.bytes as unknown as object, grid.w, grid.h, false, g.CLAMP_TO_EDGE, g.CLAMP_TO_EDGE, g.LINEAR, g.LINEAR, g.RGBA)
    for (const q of this.quads) q.setPosition(x0 * CELL, y0 * CELL).setSize(grid.w * CELL, grid.h * CELL)
  }

  /** A lasting light keeps its shadows until it moves. A flickering one sways between two spots, so its shadows dance. */
  private shine(s: Source, now: number) {
    const x = Math.round(s.x), y = Math.round(s.y)
    const key = `${x},${y},${s.radius},${s.shadows}`
    if (key !== s.key || !s.reach) {
      const tiles = s.shadows ? this.tiles : null
      const sway = s.flicker > 0 ? 1.5 : 0
      s.key = key
      s.reach = [computeReach(tiles, x - sway, y, s.radius), computeReach(tiles, x + sway, y + sway, s.radius)]
    }
    const color = toRgb(s.color)
    const power = s.intensity * (s.flicker ? flicker(now, s.phase, s.flicker, this.calm) : 1)
    const mix = s.flicker ? 0.5 + (this.calm ? 0.1 : 0.5) * Math.sin(now / 210 + s.phase * 9) : 1
    this.grid.add(s.reach[0], color, power * mix, s.glow * mix * power)
    if (mix < 1) this.grid.add(s.reach[1], color, power * (1 - mix), s.glow * (1 - mix) * power)
  }

  private spot(x: number, y: number, radius: number, color: Rgb, intensity: number, glow: number, shadows: boolean) {
    const r = computeReach(shadows ? this.tiles : null, x, y, radius, this.scratch)
    this.grid.add(r, color, intensity, glow)
    if (r.amount.length > this.scratch.amount.length) this.scratch = r
  }

  /** One light value per sprite corner. A tint set by the game (hurt, telegraph) stays the base colour under the light. */
  private tint(a: Lit, look: { min: number; base: number; last: number[] }) {
    const { last, min } = look
    if (a.tintMode !== Phaser.TintModes.MULTIPLY) { last.length = 0; return }
    if (last.length === 0 || a.tintTopLeft !== last[0] || a.tintBottomRight !== last[3]) look.base = a.tintTopLeft
    const b = toRgb(look.base)
    for (let i = 0; i < 4; i++) {
      const l = this.grid.sample(a.x + (i % 2 ? 6 : -6), a.y + (i > 1 ? 7 : -5), this.probe)
      const top = Math.max(l[0], l[1], l[2], 0.001), bright = Math.min(1, top * 0.85)
      let hex = 0
      // Mostly brightness, only a third of the light's hue: characters keep their own colours beside any fire.
      for (let c = 0; c < 3; c++) hex = (hex << 8) | Math.round(255 * b[c] * (min + (1 - min) * bright) * (0.67 + (0.33 * l[c]) / top))
      last[i] = hex
    }
    a.tintTopLeft = last[0]; a.tintTopRight = last[1]; a.tintBottomLeft = last[2]; a.tintBottomRight = last[3]
  }

  destroy() {
    this.scene.events.off('prerender', this.update, this)
    this.scene.events.off('shutdown', this.destroy, this)
    this.scene.cameras?.main?.setForceComposite(false)
    for (const q of this.quads) q.destroy()
    this.capture.destroy()
    if (this.lightTexture.manager) this.scene.sys.textures.remove(this.lightTexture) // also frees the WebGL texture
    this.sources.clear()
    this.actors.clear()
    this.callbacks = []
  }
}
