# Locare Visual & Pixel Art Style Guide

Status: Approved for Locare MVP (`Locare-32` shared palette, dataset-first + matching generated gap frames).

## 1. Resolution & Scaling Rules
- **Internal game canvas**: `320x180` px (`20x11` tiles of `16x16` px = `320x176` room + `4 px` HUD margin).
- **Integer scaling only**: x4 (`1280x720`), x6 (`1920x1080`), nearest-neighbor filtering, `roundPixels: true`, zero sub-pixel movement or anti-aliasing.
- **Grid sizes**:
  - Environment tiles & props: `16x16`
  - Player & core enemies: `16x16` (`Shield Golem` uses full `16x16` footprint + frontal slab shield; `Vault Warden` boss uses `32x32` in Batch 7)
  - Gear icons: `16x16` (1x HUD) and `64x64` (`@4x` nearest-neighbor for Armory `GearCard`)
  - Projectiles & particles: `8x8` (reflected orb `10x10`), weapon swing arcs `20x16` to `36x16`

## 2. Empirical Baseline (Angais/pixel-art-atlas-1.4m)
Measured across 38 sampled `16x16` RGBA sprites (`row_id` `101..124` plus 14 Locare subject candidates) from [Pixel Art Atlas 1.4M](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m):
- **Alpha discipline**: Strictly 1-bit transparency (`alpha` is `0` or `255` only; zero semi-transparent pixels or soft blur fringes).
- **Canvas fill**: Average `147.5 / 256` opaque pixels (~58% fill), centered inside a `14x14` to `16x16` silhouette.
- **Outline weight & hue**: Continuous `1 px` outer outline in near-black cool indigo-ink (mean dataset border luminance `5.4 / 255`; dominant border colors `#000000`, `#03030F`, `#070513`), mapped in Locare to `#0B0A0F` (`ink.outline`).
- **Light direction**: Strong **top-left key light** (mean interior luminance delta `TL - BR = +31.6 / 255`). Highlights sit on upper-left edges; cast/core shadows tuck into bottom-right edges.
- **Shading approach**: Clean 3-to-4-step cluster shading per material without noisy checkerboard dithering. Interior part separations use `#14121A` (`color.background`) or `#221F2B` (`color.surface`) rather than pure outline black.

## 3. Shared 32-Color Master Palette (`Locare-32`)
Every asset (React UI tokens, tiles, characters, gear icons, VFX, HUD) must use ONLY colors from `apps/web/public/assets/palette/locare-32.hex`:

| # | Hex | Role / Token | Usage |
|---|---|---|---|
| 01 | `#0B0A0F` | `ink.outline` | 1 px outer sprite/icon outlines, abyss pits |
| 02 | `#14121A` | `color.background` | Letterbox, void shadow, interior dark splits |
| 03 | `#221F2B` | `color.surface` | UI panels/cards, deep stone floor shadow |
| 04 | `#2E2A3A` | `color.surface.raised` | Hovered cards/dialogs, stone floor base |
| 05 | `#3A3547` | `color.border` | 2 px UI borders, wall brick dark |
| 06 | `#4F4A61` | `stone.mid` | Wall top/front faces, Shield Golem slate |
| 07 | `#6D6882` | `stone.light` | Stone bevels, steel blade mid, Warden plate |
| 08 | `#9691AB` | `steel.bright` | Blade edges, pillar highlights, Warden trim |
| 09 | `#1E3D42` | `teal.deep` | Cellar damp mortar, Wisp shadow |
| 10 | `#2F6E6B` | `teal.mid` | Reliquary floor inlay, bronze patina |
| 11 | `#4FB3A9` | `color.accent` | Pickups, `Authentic` badge, Wisp core |
| 12 | `#9CE8DC` | `teal.glow` | Pickup sparkle, reflected-orb rim, soul wisp |
| 13 | `#6E6559` | `earth.muted` | Cracked mortar, weathered floor grit |
| 14 | `#A79F8F` | `color.text.muted` | Secondary UI copy, bone/stone trim |
| 15 | `#F2E9D8` | `color.text` | Primary parchment copy, player cloak rim |
| 16 | `#FFFFFF` | `fx.flash` | Player brightest 1 px readability rim, 60 ms hit flash |
| 17 | `#592A14` | `wood.dark` | Door timber, weapon shafts, burnt soot |
| 18 | `#8F4B22` | `rattan.mid` | Woven rattan mid, leather grip, bronze shadow |
| 19 | `#C77228` | `amber.deep` | Torch falloff, rattan hoop, Forge warm brick |
| 20 | `#F2A541` | `color.primary` | Primary CTA, torchlight, Keris flame mid |
| 21 | `#F2C14E` | `color.warning` | Coin tick, pending pulse, brass boss, ember core |
| 22 | `#4A161E` | `crimson.deep` | Empty heart fill, cooled magma crust |
| 23 | `#8C2727` | `rust.dark` | Rust Hound coat, Forge brick shadow |
| 24 | `#E5534B` | `color.error` | Telegraph rings/lines, full hearts, lava mid |
| 25 | `#FF8B73` | `danger.hot` | Telegraph peak flash, Keris fire-trail hot edge |
| 26 | `#274D32` | `moss.dark` | Moss Crawler shell shadow, Cellar moss |
| 27 | `#7BC96F` | `color.success` | `Paid`/`Open` pills, Moss Crawler body, heal puff |
| 28 | `#A8D46F` | `rarity.uncommon` | `UNCOMMON` chip, moss highlight |
| 29 | `#284B7A` | `cobalt.deep` | Player tunic base, spear shaft wrap |
| 30 | `#5AA9E6` | `rarity.rare` | `RARE` chip, player tunic light, lightning mid |
| 31 | `#8FD3FF` | `color.focus` | UI focus ring, Storm Spear chain-lightning core |
| 32 | `#C17BE8` | `rarity.epic` | `EPIC` chip, Reliquary runes, Warden phase-2 orb |

## 4. Readability & Accessibility Rules
- **Figure-ground separation**: Walkable floors stay in `#221F2B` / `#2E2A3A` / `#3A3547` (low value, cool stone). Characters, weapons, and hazards own the saturated mid/high values.
- **Brightest outline on Player**: The Player wears a `#FFFFFF` / `#F2E9D8` top-left hood & cloak readability rim inside/alongside the `1 px` `#0B0A0F` grounding border so the avatar never gets lost in crowded rooms.
- **Warm danger + shape/motion (colorblind-safe)**: Enemy wind-ups, danger projectiles, and AoE rings combine warm danger colors (`#E5534B`, `#FF8B73`) with clear silhouettes and motion (dashed expanding rings, chevron dash lines, crouch/raise-arm poses).
- **Cool accent pickups**: Beneficial drops, soul wisps, and reflected shots use cool teal (`#4FB3A9`, `#9CE8DC`).
- **Rarity labels**: Rarity colors (`#A8D46F`, `#5AA9E6`, `#C17BE8`) must always be accompanied by text (`UNCOMMON`, `RARE`, `EPIC`) in UI.

## 5. Do / Don't for Dataset Remapping & Generated Frames
- **Do** remap every dataset sprite cleanly to `Locare-32` while preserving its `1 px` `#0B0A0F` silhouette border and top-left lighting.
- **Do** keep `1 px` `#0B0A0F` borders intact on all `16x16` gear icons (`0..15` bounds never clipped open at the edges).
- **Do** generate seamless `16x16` tiles so floor seams stay subtle and wall edges form continuous brick/bevel bands.
- **Don't** mix anti-aliased pixels, blur, drop shadows, or out-of-palette colors into any PNG.
- **Don't** keep any dataset sprite that resembles a recognizable character or item from an existing game.
- **Don't** change the palette order in `locare-32.hex` without updating this guide and re-quantizing affected sprites.
