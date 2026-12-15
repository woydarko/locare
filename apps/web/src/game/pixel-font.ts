import type Phaser from 'phaser'

// In-game font drawn for Locare: 7 px capitals, 2 px descenders, '#' is one pixel.
// After a change here, rebuild the menu font: python tools/font/build-webfont.py
// Canvas text is anti-aliased at 320x180 and turns to mush when scaled up, so all in-game text uses this instead.
const DRAWN = `
A .###.|#...#|#...#|#####|#...#|#...#|#...#
B ####.|#...#|#...#|####.|#...#|#...#|####.
C .###.|#...#|#....|#....|#....|#...#|.###.
D ####.|#...#|#...#|#...#|#...#|#...#|####.
E #####|#....|#....|####.|#....|#....|#####
F #####|#....|#....|####.|#....|#....|#....
G .###.|#...#|#....|#.###|#...#|#...#|.###.
H #...#|#...#|#...#|#####|#...#|#...#|#...#
I ###|.#.|.#.|.#.|.#.|.#.|###
J ..###|...#.|...#.|...#.|...#.|#..#.|.##..
K #...#|#..#.|#.#..|##...|#.#..|#..#.|#...#
L #....|#....|#....|#....|#....|#....|#####
M #...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#
N #...#|##..#|#.#.#|#..##|#...#|#...#|#...#
O .###.|#...#|#...#|#...#|#...#|#...#|.###.
P ####.|#...#|#...#|####.|#....|#....|#....
Q .###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#
R ####.|#...#|#...#|####.|#.#..|#..#.|#...#
S .####|#....|#....|.###.|....#|....#|####.
T #####|..#..|..#..|..#..|..#..|..#..|..#..
U #...#|#...#|#...#|#...#|#...#|#...#|.###.
V #...#|#...#|#...#|#...#|#...#|.#.#.|..#..
W #...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#
X #...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#
Y #...#|#...#|.#.#.|..#..|..#..|..#..|..#..
Z #####|....#|...#.|..#..|.#...|#....|#####
0 .###.|#...#|#..##|#.#.#|##..#|#...#|.###.
1 ..#..|.##..|..#..|..#..|..#..|..#..|.###.
2 .###.|#...#|....#|...#.|..#..|.#...|#####
3 #####|...#.|..#..|...#.|....#|#...#|.###.
4 ...#.|..##.|.#.#.|#..#.|#####|...#.|...#.
5 #####|#....|####.|....#|....#|#...#|.###.
6 ..##.|.#...|#....|####.|#...#|#...#|.###.
7 #####|....#|...#.|..#..|.#...|.#...|.#...
8 .###.|#...#|#...#|.###.|#...#|#...#|.###.
9 .###.|#...#|#...#|.####|....#|...#.|.##..
a ....|....|.##.|...#|.###|#..#|.###
b #...|#...|###.|#..#|#..#|#..#|###.
c ....|....|.###|#...|#...|#...|.###
d ...#|...#|.###|#..#|#..#|#..#|.###
e ....|....|.##.|#..#|####|#...|.###
f .##|.#.|###|.#.|.#.|.#.|.#.
g ....|....|.###|#..#|#..#|#..#|.###|...#|.##.
h #...|#...|###.|#..#|#..#|#..#|#..#
i #|.|#|#|#|#|#
j .#|..|.#|.#|.#|.#|.#|.#|#.
k #...|#...|#..#|#.#.|##..|#.#.|#..#
l #.|#.|#.|#.|#.|#.|.#
m .....|.....|##.#.|#.#.#|#.#.#|#.#.#|#.#.#
n ....|....|###.|#..#|#..#|#..#|#..#
o ....|....|.##.|#..#|#..#|#..#|.##.
p ....|....|###.|#..#|#..#|#..#|###.|#...|#...
q ....|....|.###|#..#|#..#|#..#|.###|...#|...#
r ...|...|#.#|##.|#..|#..|#..
s ....|....|.###|#...|.##.|...#|###.
t .#.|.#.|###|.#.|.#.|.#.|..#
u ....|....|#..#|#..#|#..#|#..#|.###
v .....|.....|#...#|#...#|.#.#.|.#.#.|..#..
w .....|.....|#...#|#...#|#.#.#|#.#.#|.#.#.
x .....|.....|#...#|.#.#.|..#..|.#.#.|#...#
y ....|....|#..#|#..#|#..#|#..#|.###|...#|.##.
z ....|....|####|...#|.##.|#...|####
! #|#|#|#|#|.|#
" #.#|#.#
# .....|.#.#.|#####|.#.#.|#####|.#.#.
$ ..#..|.####|#.#..|.###.|..#.#|####.|..#..
% ##..#|##.#.|...#.|..#..|.#...|.#.##|#..##
& .#...|#.#..|#.#..|.#...|#.#.#|#..#.|.##.#
' #|#
( .#|#.|#.|#.|#.|#.|.#
) #.|.#|.#|.#|.#|.#|#.
* .....|..#..|#.#.#|.###.|#.#.#|..#..
+ .....|..#..|..#..|#####|..#..|..#..
, ..|..|..|..|..|.#|.#|#.
- ...|...|...|###
. ..|..|..|..|..|##|##
/ ..#|..#|.#.|.#.|.#.|#..|#..
: .|.|#|.|.|#
; ..|..|.#|..|..|.#|.#|#.
< ...|..#|.#.|#..|.#.|..#
= ....|....|####|....|####
> ...|#..|.#.|..#|.#.|#..
? .###.|#...#|....#|...#.|..#..|.....|..#..
@ .###.|#...#|#.###|#.#.#|#.###|#....|.###.
[ ##|#.|#.|#.|#.|#.|##
\\ #..|#..|.#.|.#.|.#.|..#|..#
] ##|.#|.#|.#|.#|.#|##
^ ..#..|.#.#.|#...#
_ ....|....|....|....|....|....|....|####
\` #.|.#
{ ..#|.#.|.#.|#..|.#.|.#.|..#
| #|#|#|#|#|#|#
} #..|.#.|.#.|..#|.#.|.#.|#..
~ ....|....|....|.#.#|#.#.
`

export const GLYPHS: Record<string, string[]> = { ' ': ['...'] }
for (const line of DRAWN.trim().split('\n')) GLYPHS[line[0]] = line.slice(2).split('|')

const KEY = 'locare-pixel'
const ROWS = 9
const LINE = 11
const GAP = 1

type Glyph = { x: number; y: number; width: number; height: number }

/** One row of glyphs, one empty pixel apart. */
export function layoutFont(): { width: number; height: number; chars: Record<string, Glyph> } {
  const chars: Record<string, Glyph> = {}
  let x = 0
  for (const [c, rows] of Object.entries(GLYPHS)) {
    chars[c] = { x, y: 0, width: rows[0].length, height: ROWS }
    x += rows[0].length + GAP
  }
  return { width: x, height: ROWS, chars }
}

export const textWidth = (text: string) => [...text].reduce((w, c) => w + GLYPHS[c][0].length + GAP, -GAP)

/** Draws the font texture and registers it as a Phaser bitmap font. Call once, before any pixelText. */
export function registerPixelFont(scene: Phaser.Scene) {
  if (scene.cache.bitmapFont.exists(KEY)) return
  const { width, height, chars } = layoutFont()
  const texture = scene.textures.createCanvas(KEY, width, height)!
  texture.context.fillStyle = '#ffffff'
  for (const [c, g] of Object.entries(chars)) GLYPHS[c].forEach((row, y) => [...row].forEach((p, x) => { if (p === '#') texture.context.fillRect(g.x + x, y, 1, 1) }))
  texture.refresh()
  const data = {
    font: KEY, size: LINE, lineHeight: LINE,
    chars: Object.fromEntries(Object.entries(chars).map(([c, g]) => [c.charCodeAt(0), {
      ...g, centerX: 0, centerY: 0, xOffset: 0, yOffset: 0, xAdvance: g.width + GAP, data: {}, kerning: {},
      u0: g.x / width, v0: 1, u1: (g.x + g.width) / width, v1: 0,
    }])),
  }
  scene.cache.bitmapFont.add(KEY, { data, texture: KEY, frame: null })
}

type Options = { color?: number; scale?: 1 | 2; align?: 'left' | 'center' | 'right' }

/** Sharp in-game text. x is the left, centre or right edge (see align); y is the top of the capitals. Centred text must not change later. */
export function pixelText(scene: Phaser.Scene, x: number, y: number, text: string, { color = 0xf2e9d8, scale = 1, align = 'left' }: Options = {}) {
  const left = align === 'center' ? Math.round(x - (textWidth(text) * scale) / 2) : x
  return scene.add.bitmapText(left, y, KEY, text, LINE * scale).setOrigin(align === 'right' ? 1 : 0, 0).setTint(color).setDropShadow(scale, scale, 0x0b0a0f, 1)
}
