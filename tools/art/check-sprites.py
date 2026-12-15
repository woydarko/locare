"""Checks character and prop sheets against the house style: player.png and vault-warden.png (1 px dark outline).

Usage: python tools/art/check-sprites.py [sheet.png ...]   Exits 1 when a frame breaks a rule.
"""
import json
import sys
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parents[2] / "apps/web/public/assets"
PALETTE = {tuple(int(h.strip().lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)) for h in (ASSETS / "palette/locare-32.hex").read_text().split() if h.strip()}
MAX_DARK = 0.42  # player.png is 0.33; the old moss crawler was 0.70

is_dark = lambda p: p[3] > 0 and sum(p[:3]) < 60


def check(sheet: Path):
    img = Image.open(sheet).convert("RGBA")
    frames = {n: f["frame"] for n, f in json.loads(sheet.with_suffix(".json").read_text())["frames"].items()}
    problems = []
    for name, r in frames.items():
        f = img.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
        px = {(x, y): f.getpixel((x, y)) for x in range(f.width) for y in range(f.height)}
        solid = {k: p for k, p in px.items() if p[3] > 0}
        if any(p[3] not in (0, 255) for p in px.values()):
            problems.append(f"{name}: half-transparent pixels")
        if extra := {p[:3] for p in solid.values()} - PALETTE:
            problems.append(f"{name}: {len(extra)} colours outside Locare-32")
        dark = {k for k, p in solid.items() if is_dark(p)}
        if solid and len(dark) / len(solid) > MAX_DARK:
            problems.append(f"{name}: {len(dark) / len(solid):.0%} dark pixels (max {MAX_DARK:.0%})")
        # An outline pixel touches a coloured pixel. Dark pixels that touch none are a blob.
        blob = [k for k in dark if not any((k[0] + dx, k[1] + dy) in solid and (k[0] + dx, k[1] + dy) not in dark for dx in (-1, 0, 1) for dy in (-1, 0, 1))]
        if len(blob) > 2:
            problems.append(f"{name}: {len(blob)} dark pixels not next to a colour (outline thicker than 1 px)")
    return problems


if __name__ == "__main__":
    sheets = [Path(a) for a in sys.argv[1:]] or sorted([*(ASSETS / "sprites").glob("*.png"), ASSETS / "vfx/props.png"])
    bad = 0
    for s in sheets:
        found = check(s)
        bad += bool(found)
        print(f"{'FAIL' if found else 'ok  '} {s.name}" + "".join(f"\n       {p}" for p in found[:4]) + (f"\n       ... {len(found) - 4} more" if len(found) > 4 else ""))
    sys.exit(bad > 0)
