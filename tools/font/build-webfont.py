"""Builds the menu web font from the glyphs drawn in apps/web/src/game/pixel-font.ts, so menus and game share one font.

Run after changing a glyph: python tools/font/build-webfont.py   (needs: pip install fonttools brotli)
"""
import re
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables import otTables as ot

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "apps/web/src/game/pixel-font.ts"
OUT = ROOT / "apps/web/public/assets/fonts/locare-pixel.woff2"
PX = 100  # font units per pixel; 10 pixels per em, so font-size 20px draws 2px pixels

drawn = re.search(r"const DRAWN = `\n(.*?)`\n", SRC.read_text("utf8"), re.S).group(1)
# The glyph list sits in a template literal, where \\ and \` are one character.
lines = re.sub(r"\\([\\`])", r"\1", drawn).strip("\n").split("\n")
glyphs = {" ": ["..."], **{l[0]: l[2:].split("|") for l in lines}}


def outline(rows):
    """Closed contours around the filled pixels, without inner edges (inner edges would show as hairlines)."""
    edges = {}
    filled = {(x, 6 - y) for y, row in enumerate(rows) for x, p in enumerate(row) if p == "#"}
    for x, y in filled:
        for (dx, dy), a, b in [((0, 1), (x, y + 1), (x + 1, y + 1)), ((1, 0), (x + 1, y + 1), (x + 1, y)), ((0, -1), (x + 1, y), (x, y)), ((-1, 0), (x, y), (x, y + 1))]:
            if (x + dx, y + dy) not in filled:
                edges.setdefault(a, []).append(b)
    contours = []
    while edges:
        start = at = next(iter(edges))
        path, came = [], (0, 0)
        while True:
            options = edges[at]
            # Where two pixels touch only at a corner, turn right to stay on the same pixel.
            to = next((o for o in options if (o[0] - at[0], o[1] - at[1]) == (came[1], -came[0])), options[0])
            options.remove(to)
            if not options:
                del edges[at]
            step = (to[0] - at[0], to[1] - at[1])
            if step != came:
                path.append(at)
            at, came = to, step
            if at == start:
                break
        contours.append(path)
    return contours


order, cmap, metrics, outlines = [".notdef"], {}, {".notdef": (600, 0)}, {".notdef": TTGlyphPen(None).glyph()}
for char, rows in glyphs.items():
    name = f"uni{ord(char):04X}"
    pen = TTGlyphPen(None)
    for contour in outline(rows):
        pen.moveTo(tuple(v * PX for v in contour[0]))
        for point in contour[1:]:
            pen.lineTo(tuple(v * PX for v in point))
        pen.closePath()
    order.append(name)
    cmap[ord(char)] = name
    outlines[name] = pen.glyph()
    metrics[name] = ((len(rows[0]) + 1) * PX, 0)

fb = FontBuilder(10 * PX, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(outlines)
fb.setupHorizontalMetrics({n: (w, getattr(outlines[n], "xMin", 0) or 0) for n, (w, _) in metrics.items()})
fb.setupHorizontalHeader(ascent=9 * PX, descent=-2 * PX)
fb.setupNameTable({"familyName": "Locare Pixel", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=9 * PX, sTypoDescender=-2 * PX, usWinAscent=9 * PX, usWinDescent=2 * PX, sCapHeight=7 * PX, sxHeight=5 * PX)
fb.setupPost()
# Colour layers in the plain text colour. Chrome on Windows draws colour glyphs as shapes, without the ClearType
# filter that puts a grey column beside every stem. Browsers without COLRv1 use the normal outlines.
fb.setupCOLR({n: {"Format": ot.PaintFormat.PaintGlyph, "Paint": {"Format": ot.PaintFormat.PaintSolid, "PaletteIndex": 0xFFFF, "Alpha": 1}, "Glyph": n} for n in order if outlines[n].numberOfContours > 0}, version=1)
fb.setupCPAL([[(1, 1, 1, 1)]])
fb.font["head"].created = fb.font["head"].modified = 0  # same bytes on every run
fb.font.recalcTimestamp = False
fb.font.flavor = "woff2"
fb.save(OUT)
print(f"{OUT.name}: {len(glyphs)} glyphs, {OUT.stat().st_size} bytes")
