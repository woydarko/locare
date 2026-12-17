# Game Design Document: Locare

Status: Approved (2026-12-13). Numbers marked *tune* are starting values to adjust in playtests. Companion to `docs/PRD.md`; feature IDs refer to the PRD.

## 1. Vision
- **Elevator pitch**: a short, punchy top-down pixel dungeon run (3-5 minutes) where the best weapons belong to other players, and you can rent them by the minute.
- **The rule above all others**: Locare must be fun with the free base kit alone. Renting is a spice that changes *how* you play, never a requirement to win. If a run is not fun without paying, the design is wrong.
- **Feel words**: snappy, readable, cozy-dark (warm torchlight in a stone vault, not grimdark).

### Design pillars
1. **Tight and fair combat**: every hit and every miss is the player's fault, never the controls'. Generous dodge, clear telegraphs, instant feedback.
2. **Short sessions, quick restarts**: one run fits a coffee break; death to new run in under 5 seconds.
3. **Gear changes your verbs**: rented gear adds a new way to play (fire trails, chain lightning, reflecting shots), not just bigger numbers.
4. **Payment is calm and invisible**: money never interrupts a fight; a soft coin chime and a small HUD meter are the only signals.

## 2. Setting and tone
The **Vault of Locare**: an old underground armory where legendary relics were stored and later scattered among adventurers. Players descend through three floors (Cellar, Forge, Reliquary) to face the **Vault Warden**, a living suit of armor that guards the deepest hall. Gear names carry light Nusantara flavor (keris, rattan, lantern) in an original world; no real-world religious or cultural symbols are used as enemies.

## 3. Core loop
```
Village (main menu) -> (optional) Armory: rent gear + set budget
      -> Run: map -> Floor 1 (4-5 rooms) -> map -> Floor 2 (5 rooms) -> map -> Floor 3 (5-6 rooms) -> map -> Boss
      -> Summary (score, time, receipt) -> Play again / Armory
```
- **Village**: every person is a menu entry: gatekeeper (Play), blacksmith (Armory), merchant (My Stall), tinker (Settings). Interacting opens the screen at once, with no dialogue first. The person says one short line with voice when that screen closes; the line never blocks the player. After a run the player wakes at the gate and the gatekeeper comments on the victory, death or early exit once the summary is closed. Screens opened from the quick menu close in silence. Villagers, the cat and the notice board have no screen and answer right away.
- **Stage map**: before every stage a paper map shows the Cellar, Forge, Reliquary and Vault Warden as small rooms, with one mark per room of this run. The player's figure walks to the next stage; cleared stages get a check. Stages nobody has reached yet in this browser are shapes named "???". Any confirm key or a click goes on. Rental time stands still while the map is open.
- **Moment to moment (seconds)**: move, read telegraph, dodge, strike, chain kills.
- **Room (20-40 s)**: doors lock, enemies spawn in 1-2 waves, room cleared, doors open, small heal chance.
- **Run (3-5 min)**: escalate enemy mix per floor, boss at the end. Personal best time and score saved locally.
- **Meta (across runs)**: Bestiary (enemies seen/defeated), personal bests, list of gear you have tried. No grinding currency, no pay-to-progress.

## 4. Controls (keyboard first)
| Action | Keyboard | Gamepad (F-15, Could) |
| --- | --- | --- |
| Move (8-way) | WASD / Arrow keys | Left stick |
| Attack | J or Left mouse | X / Square |
| Dodge-roll | K or Space | A / Cross |
| Gear skill (if gear has one) | L or Right mouse | B / Circle |
| Interact / confirm (village: opens the person's screen at once; Space too when somebody is near) | E / Enter, or click | A |
| Pause | Esc / P | Start |
Attack direction: last movement direction (keyboard) or mouse direction if the mouse moved in the last second. Inputs buffer for 120 ms (*tune*) so an attack pressed during a dodge fires when the dodge ends.

## 5. Player
| Stat | Value |
| --- | --- |
| Health | 6 hearts (12 half-hearts) |
| Move speed | 90 px/s at 320x180 internal resolution (*tune*) |
| Dodge-roll | 0.30 s, 70 px distance, i-frames 0.05-0.25 s, cooldown 0.45 s (*tune*) |
| Hurt invulnerability | 0.8 s with blink |
| Base weapon: Vault Blade | 3-hit combo (1, 1, 2 damage), 0.28 s per swing, short lunge on hit 3, arc 100 degrees, range 22 px |
Death: slow-motion 0.5 s, fade, summary. Restart button focused by default.

## 6. Juice checklist (core, F-02)
- Hit-stop 50 ms on normal hits, 90 ms on kills (*tune*).
- Enemy white flash 60 ms + knockback 40 px.
- Screen shake: small on kill, medium on player hurt, large on boss phase change; master toggle in settings.
- Damage numbers small and short-lived; crits do not exist (keeps it readable).
- Particles: dust on dodge, sparks on hit, soul wisp on kill.
- Sound on every action (see section 11); slight random pitch (plus or minus 5%) to avoid repetition.
- Camera: light look-ahead in movement direction, room-bounded.
- Telegraphs: every enemy attack shows a 0.4-0.6 s wind-up with a visual cue (glow, crouch, ground marker).

## 7. Enemies
| Enemy | Floor | Behavior | HP | Damage | Telegraph |
| --- | --- | --- | --- | --- | --- |
| Moss Crawler | 1+ | Walks toward player, short lunge | 3 | 1 | Crouch + shake 0.5 s |
| Lantern Wisp | 1+ | Keeps distance, shoots slow orb (3 s cooldown) | 2 | 1 | Lantern brightens 0.6 s |
| Rust Hound | 2+ | Fast circle-strafe, dash bite | 4 | 1 | Ground line marker 0.45 s |
| Shield Golem | 2+ | Blocks frontal hits, slam AoE | 8 | 2 | Raises arms 0.6 s, red ring on ground |
| Ember Bat swarm (3) | 3 | Erratic flight, contact damage | 1 each | 1 | Wing flash before dive 0.4 s |
Enemy count per room: Floor 1: 3-5, Floor 2: 4-7, Floor 3: 5-8 (*tune*), always in 1-2 waves.

### Boss: the Vault Warden (HP 60, *tune*)
- Phase 1 (100-60%): sword sweep (wide arc, 0.6 s wind-up), shield charge (straight line, ground marker).
- Phase 2 (60-25%): adds a ring of 8 slow projectiles after each charge; summons 2 Moss Crawlers once.
- Phase 3 (below 25%): faster sweeps, armor cracks visually, music layer intensifies.
- Fair-play rules: never two unrelated attacks at once; every attack dodgeable with one roll.

## 8. Rooms and floors
- Rooms are hand-made templates (12-15 templates total), each 20x11 tiles of 16 px, chosen in a seeded random order per run so runs feel different but stay hand-crafted.
- Floor 1 Cellar (4-5 rooms), Floor 2 Forge (5 rooms, lava edges that only hurt if you stand in them), Floor 3 Reliquary (5-6 rooms, pillars for cover), then Boss hall.
- After each cleared room: 25% chance of a half-heart drop; one guaranteed full heart before the boss.
- Target run length: 3-5 minutes for an average player; 2:30 speedrun possible.

## 9. Gear (rentable relics)
Gear exists as Spore DOB items in the Locare cluster on CKB testnet. It never leaves its owner's wallet; renting grants the effect for the paid minutes only.

### Launch set (core: three weapons)
| Gear | Slot | Rarity | What it changes | Numbers (*tune*) |
| --- | --- | --- | --- | --- |
| **Ember Keris** | Weapon | Rare | Fast stabbing combo; dodging leaves a fire trail that burns enemies walking through it | 4-hit combo 0.2 s/swing, 1 dmg; trail 1.5 s, 1 dmg per 0.5 s |
| **Storm Spear** | Weapon | Epic | Long reach thrust; every 3rd hit chains lightning to up to 3 nearby enemies | Range 34 px, 2 dmg, 0.35 s; chain 2 dmg, 60 px jump |
| **Rattan Ward** | Weapon + shield | Rare | Hold the gear skill to raise a shield that reflects projectiles back; base blade still attacks | Block arc 120 degrees, reflected orb 2 dmg, move speed -40% while blocking |

### Stretch set (F-13: two trinkets)
| Gear | Slot | Rarity | What it changes |
| --- | --- | --- | --- |
| **Wind Sandals** | Trinket | Rare | Second dodge-roll before cooldown (double dash) |
| **Lantern of Echoes** | Trinket | Uncommon | Reveals enemy telegraphs 0.15 s earlier and shows the next room's enemy count |

### How each item shows itself (art `vfx/gear-fx`, code `game/fx/gear-fx.ts`)
Looks only: damage, range and timing stay in the tables above. The item is seen in the hero's hand and is gone in the frame the rental ends.
- **Vault Blade (free)**: the sword sweeps down, then up, with a steel crescent behind it; the third hit is bigger and gold.
- **Storm Spear**: pulls back and thrusts. The tip crackles now and then after hit 1 and all the time after hit 2. Hit 3 calls lightning from above, then bolts jump from enemy to enemy 40 ms apart.
- **Ember Keris**: quick alternating flame cuts with flying embers; the roll leaves one connected burning path that dies in the order it was lit and leaves scorch marks.
- **Rattan Ward**: carried on the back arm, snaps up in front; a reflected shot gives a teal shock ring, rattan splinters and a bright trail on the orb.
- **Wind Sandals**: wings at the ankles while the second roll is there, beating fast when it is the moment to use it. Roll 1: light streaks. Roll 2: swirl ring, feathers, afterimages.
- **Lantern of Echoes**: floats beside the hero and gives real light. A warning sends a ring and sparks over the floor, and a flame-eye sign stays above that enemy until it strikes.

Balance rule: a rented weapon should cut average run time by about 15-25% for an average player (*tune*), never make the player invulnerable, and never be required to beat the boss.

### On-chain content of a gear item (DOB content, JSON, proposal)
`{ "game": "locare", "gear": "storm-spear", "v": 1, "rarity": "epic", "slot": "weapon", "edition": 3 }`
Stats and sprites live in the game client keyed by `gear` and `v`; the chain proves identity, ownership and authenticity (cluster). Editions let several copies of the same gear exist with different owners.

## 10. Renting inside the game (UX)
- **Armory screen** (from title): grid of gear cards (sprite, name, rarity label, effect one-liner, price per minute, owner status: Open / Closed, "Authentic" badge). Selecting a card shows a 3-second looping preview of the effect.
- **Budget step**: slider "Max minutes" (1-10, default 5); shows a small bill (max cost, fees about, at most) and current channel balance. Confirm starts onboarding if needed (PRD F-04), otherwise starts the run.
- **During the run**:
  - HUD bottom-left: gear icon + a small ring that fills over 60 s of *active play*; at each minute a soft coin chime and "+1 min" float.
  - Pause, menus and death screens stop the meter.
  - If a minute payment is not accepted within 20 s: icon pulses amber "Payment pending". If it still fails, the gear stays until the room is cleared or 20 s pass, then fades with "Rental ended: payment failed. No further charges." The base blade returns.
  - Budget reached: same graceful fade at the end of the room, message "Rental time used".
- **Owner leaves mid-run**: the next minute gets no invoice; HUD shows "Rental ended: payment failed. No further charges."; the gear stays until the room is cleared or 20 s pass, then fades. That minute is never charged.
- **Summary**: time, score, rooms cleared, gear used, minutes paid, CKB spent, fees, each payment with status and a link to details.

## 11. Audio
- SFX: swing, hit, kill, hurt, dodge, pickup, door lock/unlock, boss telegraphs, coin tick (soft, distinct, never louder than combat).
- Music: one village loop (quiet lute and harp, D dorian, tuned to the portal hum, softer while a menu is open), one dungeon loop (calm, rhythmic), one boss loop with an extra layer for phase 3.
- Volume sliders: Master, Music, SFX. Default music 60%, SFX 80%.
- Ambience: one looping bed per floor and for the village, under the music; torches, campfire and portal get louder as the player comes near.
- Sources: sound effects and ambience generated with ElevenLabs (user decision 2026-12-15, list in `tools/sfx/generate.mjs`), village music with Eleven Music (`tools/sfx/music.mjs`), other music from CC0 packs; licenses in `apps/web/public/assets/LICENSES.md`.

## 12. Art direction (2D pixel)
- Internal resolution 320x180, integer scaling (x4 = 1280x720, x6 = 1920x1080), nearest-neighbor, no sub-pixel rendering.
- Tiles 16x16, characters 16x16 (player) to 32x32 (boss); gear icons 16x16 with a 1 px outline.
- Palette: one limited palette (about 32 colors) shared by tiles, characters and UI; warm torchlight (amber/orange) against cool stone (slate/teal). Final palette recorded in DESIGN_SYSTEM.md.
- Light: only from things that are drawn burning or glowing (torches, braziers, campfire, lamps, lit windows, forge, portal, the wisp's lantern, magic orbs, fire trails, lightning, an opened door). Rooms have an even base light, and nothing shines outside the arena. Attack warnings are red marks on the floor, not light.
- Readability rules: player has the brightest outline; enemy attacks use the warm danger color; pickups use the cool accent; rarity colors are always paired with a text label.
- Sources (user decision 2026-12-13): first **Pixel Art Atlas 1.4M** (https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m, license CC0-1.0, 1.41M AI-generated 16x16 sprites with captions; searchable via the Hugging Face datasets-server search API). Anything missing (tiles, animation frames, boss, UI frames) is generated by the creative agent (agy) in the same style: 16x16, same outline and shading, shared palette. Record every used sprite's row_id in `apps/web/public/assets/LICENSES.md`.

## 13. Difficulty and accessibility
- One difficulty tuned for a first-time player to reach the boss in 2-3 runs.
- Options: screen shake Off/Low/Full, flashes Off/On, music/SFX volume, show input prompts always.
- No time pressure outside combat; pause anywhere.
- Colorblind-safe: telegraphs use shape + motion, not only color.

## 14. Scope (core vs stretch)
| Item | Priority |
| --- | --- |
| Player kit, 4 enemies (Crawler, Wisp, Hound, Golem), boss, 12 room templates, 3 floors | Core |
| Juice checklist, SFX, 2 music loops, settings | Core |
| Three launch weapons with rental meter | Core |
| Ember Bat swarm, 3 extra room templates | Stretch |
| Two trinkets | Stretch (F-13) |
| Gamepad | Stretch (F-15) |
| Bestiary screen | Stretch |

## 15. Playtest plan
- Day 2 evening: greybox run (no art) played by the builder 10 times; fix controls first.
- Day 3: art pass; 1-2 outside testers play 2 runs each; collect: "Did controls feel good (1-5)? Did you want to play again (yes/no)? What was confusing?"
- Day 4: rental playtest with real testnet payments; check that the payment meter never distracts during fights.
- Tuning knobs exposed in one config file (`tuning.ts`) so numbers change without code edits.

## 16. Out of scope (game side)
Multiplayer, PvP, procedural room generation beyond template shuffling, crafting, inventory beyond one rented gear slot, story cutscenes, mobile touch controls.
