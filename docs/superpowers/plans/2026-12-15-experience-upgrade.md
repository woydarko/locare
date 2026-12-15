# Experience upgrade: plan and shared contract

User request (2026-12-15): HUD and text outside the arena; lots of animation, above all a living environment (burning torches that really light the room, ambience, global-illumination feel); the main menu becomes a village to explore, with stalls and characters that open Play, Armory, My Stall and Settings; drop the tagline; a new pixel logo that matches the game; rich audio made with ElevenLabs; redraw every sprite whose pixels do not match the game. Submission deadline 2026-12-18 23:59 UTC. Feature freeze for this upgrade: 2026-12-17 12:00 +0700.

## House style (all art)
- References: `sprites/player.png` and `sprites/vault-warden.png`. One game pixel = one image pixel, never scaled or rotated art, 16x16 characters (boss 32x32), 16x16 tiles, colours from `palette/locare-32.hex` only, alpha 0 or 255.
- Outline is exactly 1 px of `#0B0A0F`. No dark blob or shadow around a sprite; shadows are drawn by the game.
- `python tools/art/check-sprites.py <sheets>` must pass for every character and prop sheet.
- Atlases: PNG plus TexturePacker hash JSON, same shape as `sprites/player.json`. Frame names `<anim>-<n>` starting at 0; BootScene turns each prefix into the animation `<atlas>:<anim>`.
- Original work only. Never copy another game's characters, look, names or music.

## View contract (foundation, orchestrator)
- The canvas fills the window at a whole number of device pixels per game pixel. World coordinates do not change: the arena is still 0..320 x 0..180.
- `src/game/view.ts`: `view` = `{ width, height, left, top, right, bottom }` in world units for arena scenes (left and top are negative). `fitArena(scene)` keeps the main camera centred on the arena, also after a resize. There are always at least 16 game pixels above and below the arena.
- `HudScene` (key `Hud`) runs on top of `Run` with its own camera. It draws hearts, floor and room, boss bar, rental meter, key prompts, messages and the pause panel outside the arena, from `src/game/hud/hud-state.ts`. Effects on the `Run` camera (light, shake, flash) never touch the HUD.

## Ownership (one writer per file)
| Stream | Branch / place | Owns |
| --- | --- | --- |
| Foundation | main worktree | `view.ts`, `GameRoot.ts`, `scale.ts`, `hud/*`, `RunScene.ts` HUD parts, `BootScene.ts` |
| Art 1: enemies and props | main worktree, assets only | `sprites/{moss-crawler,lantern-wisp,rust-hound,shield-golem,ember-bat}.*`, `vfx/props.*` |
| Art 2: village and logo | main worktree, assets only | `village/*`, `ui/logo-locare.*` |
| Audio | branch `exp/audio` | `public/assets/audio/*`, `src/game/audio/*`, `src/ui/ui-sound.ts`, `tools/sfx/*`, one-line calls in `Player.ts`, `Enemy.ts`, `VaultWarden.ts` |
| Lighting | branch `exp/lighting` | `src/game/fx/{lighting,ambience}*.ts`, `RoomController.ts` (torches, props), one-line hooks in `RunScene.ts` |
| Village | branch `exp/village` | `src/game/scenes/VillageScene.ts`, `src/game/village/*`, `App.tsx` menu wiring |

## Rules for every stream
- Payments come first: never change `src/rental`, `src/fiber`, `src/owner`, `functions`, or when `gameEvents` `frame`, `room:cleared`, `run:start`, `run:end` fire.
- Settings stay honoured: shake, flashes, volumes, always-show-prompts, and `prefers-reduced-motion` for new decorative motion.
- 60 fps on a laptop with integrated graphics. The whole page must also work in headless Chrome with software rendering (the demo stall runs there).
- The demo stall script clicks a DOM button whose text is exactly `My Stall`, then `Open`. Those buttons must keep existing in the DOM.
- Secrets: the ElevenLabs key is only in `tools/sfx/.env` (gitignored). Never print it, copy it, commit it, or ship it to the browser.
