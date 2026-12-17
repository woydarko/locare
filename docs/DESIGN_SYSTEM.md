# Design System

## Design direction
- Brand attributes: **warm** (torchlight, parchment, coins), **crisp** (pixel-perfect, readable at a glance), **trustworthy** (receipts and statuses always visible and honest).
- Supported devices: desktop browsers (Chrome, Edge, Firefox latest) at 1280x720 and up, keyboard + mouse. Menus must stay usable down to 390 px width (layout must not break), but gameplay is desktop-only.
- References (borrow, do not copy): classic top-down action-adventure readability (clear silhouettes, telegraphed attacks); cozy pixel games' warm UI panels; Fiber tutorial pages' channel-stage progress lists (for onboarding).

## UI tokens
Proposal - needs approval. Contrast values are to be verified with a checker in Phase 5.
| Token | Value | Usage |
| --- | --- | --- |
| color.background | #14121A | Page and game letterbox |
| color.surface | #221F2B | Panels, cards |
| color.surface.raised | #2E2A3A | Hovered/selected cards, dialogs |
| color.border | #3A3547 | Panel borders (2 px, pixel style) |
| color.text | #F2E9D8 | Primary copy (parchment) |
| color.text.muted | #A79F8F | Secondary copy |
| color.primary | #F2A541 | Main actions, torchlight accent |
| color.accent | #4FB3A9 | Info, pickups, "Authentic" badge |
| color.success | #7BC96F | Paid, Ready |
| color.warning | #F2C14E | Pending |
| color.error | #E5534B | Failed, danger telegraphs (always with a text label) |
| paper / ink / ink.soft / ink.paid / ink.failed | #F2E9D8 / #221F2B / #592A14 / #274D32 / #8C2727 | Receipt and ledger: dark ink on paper |
| color.focus | #8FD3FF (on paper #284B7A) | Focus ring (1 kit pixel outline + 1 offset) |
| rarity.uncommon / rare / epic | #A8D46F / #5AA9E6 / #C17BE8 | Always paired with the rarity word |
| font.display | "Locare Pixel" 2x the body size (32 to 40 px) | Titles |
| font.body | "Locare Pixel" 16 to 20 px, set from the device pixel ratio | Body copy |
| px | `--px` = font size / 10, always a whole number of device pixels | One kit pixel = one font pixel. Every size in the menus is a multiple of it |
| space.unit | 2 kit pixels (scale 2, 4, 6, 8, 12, 16) | All spacing |
| radius.control | 0 px (square pixel corners) | Buttons, inputs, cards |
| borders | 9-slice PNG from `public/assets/ui/kit` | Frames, buttons, fields, sliders |

## Layout rules
- Game canvas: internal 320x180, integer scale to the largest fit (x4 at 1280x720, x6 at 1920x1080), centered, letterboxed with `color.background`.
- Overlay screens (React) sit above the canvas in a centered panel of 480 kit pixels (My Stall 600, Join Fiber 440, receipt 380), never wider than the screen. The header stays, the body scrolls. Layouts switch on the width of the panel (container queries); below 600 px the frame gets thinner.
- Grid: the Armory rack holds as many 130-pixel cards as fit (3 in the full panel, 1 on a phone).
- Mobile behavior: menus stack vertically; a notice says "Best played on desktop with a keyboard".

## Components
All states: default, hover, focus, disabled, loading, success, error.
- **Kit**: files, sizes and 9-slice borders are in `docs/superpowers/plans/2026-12-17-pixel-panels.md`. Each frame sits over a plain colour, so a missing file leaves a plain box that still works.
- **Panel**: iron frame, title on a hanging sign, portrait of the person it belongs to (tinker: Settings; blacksmith: Armory, Budget; merchant: My Stall; gatekeeper: Join Fiber, Paying minute 1), `Esc` with a close cross. Text has the same hard one-pixel shadow as in the game.
- **Recess** (`.inset`): flat dark slot for a group of controls or figures; keeps small text off the planks.
- **Primary button**: gold; **secondary button**: iron. Hover and pressed are own images; pressed moves the label 1 pixel down. Disabled is dark with muted text. Loading hides the label behind three dots and keeps width and accessible name.
- **Gear card** (weapon rack): 16x16 sprite at 2 kit pixels in a socket of its rarity, name, rarity word, lantern with Open or Closed, effect, seal with "Authentic" (tooltip "Verified on CKB: Locare collection"), price with coin, one wide button. Closed gear is darkened. Empty places finish the row.
- **Slider, select, checkbox, number field**: native elements with kit art. Where the browser allows it (`appearance: base-select`) the open list has the pixel look too; Esc closes the list first, then the panel.
- **Bill**: label, dotted line, amount; the total under a rule. Used in Budget and on the receipt.
- **Status pill**: icon + word, never color alone.
- **Stage list** (onboarding/channel opening): a path with a mark per step (done seal, turning hourglass, empty ring); the details of the current step open under it.
- **Paper**: receipt (Run summary) and ledger (payments in My Stall), dark ink.
- **Banner**: gold note or red alert frame; errors keep `role="alert"`.
- **Form field**: label above, helper text below, error text in `color.error` with an icon, `aria-describedby` linking.
- **Toast**: bottom-right, 4 s, used for payment confirmations outside a run.
- **HUD rental meter** (in Phaser, not React): 16x16 gear icon + ring that fills over 60 s of active play; coin float "+1 min"; amber pulse when pending.

## Accessibility
- Keyboard: every menu reachable by Tab/Shift+Tab and arrow keys; Enter confirms; Esc closes dialogs and pauses the game; visible focus ring always.
- Contrast: text >= 4.5:1, large text >= 3:1, verified with a contrast checker in Phase 5 (results recorded below).
- Semantic labels: buttons have text; icons have `aria-label`; payment statuses are text.
- Contrast computed 2026-12-17 for the kit colours: muted text 6.2 on planks and 7.1 in a recess, primary button 9.0, paper inks 7.2 and up, key caps 5.3, secondary button hover 7.0.
- Motion: respect `prefers-reduced-motion` (disable screen shake and menu slide animations by default when set); settings toggles for screen shake and flashes.

## Screen states
| Screen | Empty | Loading | Error | Populated |
| --- | --- | --- | --- | --- |
| Armory | "No gear for rent right now. Play with the Vault Blade." | Skeleton cards | "Rentals unavailable. You can still play." + retry | Gear grid |
| Onboarding | - | Stage list with current step | Step-specific fix ("Faucet funds not arrived yet: retry") | Ready summary |
| My Stall | "You don't own Locare gear yet." | Skeleton | "Cannot reach chain" / "Cannot receive yet" with fix | Gear list + earnings |
| Run summary | - | "Finalizing payments..." | Lists failed minutes honestly | Score + receipt |

## Approval
Design owner: user. Source of truth: this file and `docs/GDD.md` (art direction). Status: Proposal - needs approval.

---

## Hackathon UI addendum

### 1. Screen inventory
| Screen | PRD journey / feature | Purpose | Key components | States | Wireframe |
| --- | --- | --- | --- | --- | --- |
| Village (main menu) | J1 / F-01 | Start playing fast | Night village to walk through: gatekeeper (Play), blacksmith (Armory), merchant (My Stall), tinker (Settings); the same four as a quiet DOM quick menu; logo on first load | first visit (hint), default, back from a run (at the gate) | W1 |
| Stage map | J1 / F-01 | Show progress before each stage | Paper map with four small rooms, footprints, room marks, player figure, one line with the key to press | here, cleared, known from an earlier run, unexplored | - |
| Run (HUD) | J1, J2 / F-01, F-02, F-07 | Play | Hearts, floor/room, rental meter, pause | playing, paused, pending, faded | W2 |
| Armory | J2 / F-05 | Choose gear to rent | Gear cards, filter by slot, preview | empty, loading, error, populated | W3 |
| Budget + Onboarding | J2 / F-04, F-06 | Set max minutes; join Fiber if needed | Slider, cost box, stage list, faucet link | waiting funds, opening, ready, error | W4 |
| Run summary | J2 / F-10 | Score and receipt | Stats, payment list, Play again | finalizing, done, partial failure | W5 |
| My Stall | J3, J4 / F-08, F-09 | Owner listing and earnings (tab must stay open) | Gear list, price field, Open/Closed toggle, live earnings, receiving capacity | empty, receiving full, populated, live | W6 |
| Settings | F-03, F-12 | Audio and comfort | Sliders, toggles | default | - |

### 2. Flow
Golden path: Title -> Armory -> select Storm Spear -> Budget (5 min) -> Onboarding (if first time) -> Run (meter ticks each minute) -> Boss -> Summary with receipt -> Title.
Owner path: Title -> My Stall -> Onboarding -> set price -> Open -> keep tab open -> coins drop in live per paid minute -> Closed.
Main failure branch: tick not accepted -> HUD amber pulse -> room cleared -> gear fades -> run continues -> Summary lists the failed minute.

### 3. Wireframes (ASCII, golden path first)
W3 Armory:
```
+--------------------------------------------------------------+
| LOCARE  ARMORY                          Channel: 42.0 CKB  [x]|
| [All] [Weapons] [Trinkets]                                    |
| +------------------+ +------------------+ +------------------+|
| | [spear 64px]     | | [keris 64px]     | | [shield 64px]    ||
| | Storm Spear      | | Ember Keris      | | Rattan Ward      ||
| | EPIC             | | RARE             | | RARE             ||
| | Chain lightning  | | Fire trail dodge | | Reflect shots    ||
| | 1.0 CKB / min    | | 0.8 CKB / min    | | 0.5 CKB / min    ||
| | (o) Open  [Auth] | | (o) Open  [Auth] | | ( ) Closed       ||
| | [ Rent ]         | | [ Rent ]         | | [ unavailable ]  ||
| +------------------+ +------------------+ +------------------+|
+--------------------------------------------------------------+
```
W4 Budget + Onboarding:
```
Rent Storm Spear              Max minutes: [-] 5 [+]
Max cost: 5.0 CKB + fees ~0.05 CKB   Your channel: 42.0 CKB
[ Start run ]
-- first time only --
Join Fiber (about 2 min)
 [x] Create game wallet
 [>] Get test CKB  (address ckt1...  [Copy] [Open faucet])  Waiting for funds...
 [ ] Connect to Fiber network (Bottle)
 [ ] Open payment channel (500 CKB locked; 400 spendable, refundable on close)
```
W2 Run HUD:
```
<3<3<3<3<3<3                 Floor 2 - Room 3
(game 320x180)
[spear] (ring 0:42)  4 min paid  4.0 CKB
```
W5 Summary:
```
VAULT CLEARED   Time 3:58   Score 12,400   Rooms 15/15
Rented: Storm Spear  Minutes paid 4  Spent 4.00 CKB  Fees 0.02 CKB
 min 1  Success  0x9f3a...  | min 2  Success  0x1b77...
 min 3  Paid     0x6c20...  | min 4  Not charged (owner closed stall)
Proof: each paid minute's preimage hashes to its payment hash [details]
[ Play again ]  [ Armory ]
```
W6 My Stall:
```
MY STALL   Status: (o) Open ( ) Closed   Can receive: 120 CKB   Keep this tab open to earn
Storm Spear #3   Price [1.0] CKB/min   Rented now: yes
Earnings today: 12.0 CKB   Renting now: Storm Spear (renter 0x02ab..)
 12:01 min 4  Paid  1.0 | 12:00 min 3  Paid  1.0 ...
```

### 4. Type scale
Locare Pixel, drawn for this game (7 px capitals, fallback `ui-monospace, monospace`), one weight. Source: `apps/web/src/game/pixel-font.ts`; the menu web font is built from it with `tools/font/build-webfont.py`. Only 1x (body) and 2x (h2) sizes: one font pixel must be a whole number of device pixels, so `menuFontSize()` picks 16 to 20 px for the screen scaling. The game canvas follows the same rule (`computeScale()`). In-game text uses the same glyphs as a bitmap font at 320x180; never use Phaser `add.text`, it is anti-aliased and turns blurry when scaled up. Max line length 70 characters.

### 5. Color roles
See UI tokens. Decision: dark theme only. Contrast checks (to run in Phase 5): text on background, text.muted on surface, primary button text on primary, error text on surface, warning text on surface.

### 6. Spacing and grid
Base 4 px; scale 4/8/12/16/24/32/48; container 960 px; breakpoints 390/768/1280; mobile-first CSS.

### 7. Icons and imagery
One pixel icon set drawn at 16x16 (coin, heart, lock, check, clock, warning, chain-link for Fiber). Gear sprites 16x16 original. Base tiles/characters from CC0 packs (license verified and listed in `apps/web/public/assets/LICENSES.md`). Logo: "LOCARE" pixel wordmark with a coin replacing the O.

### 8. Motion
Tokens: `motion.fast` 120 ms, `motion.base` 200 ms, easing `steps(4)` for pixel UI, `ease-out` for overlays. Animate: panel drops in (4 steps), gear icon lifts on card hover, hourglass, new ledger lines, coin float. Reduced motion: no lifts, no slides, instant swaps; game screen shake off. Wow moment: split screen, each paid minute fires a coin from the renter's HUD and drops it into the owner's earnings counter at the same moment (W2 + W6).

### 9. Voice and copy
Tone: friendly guild clerk, short and clear. Buttons are verbs ("Rent", "Start run", "Open stall"). Errors: what happened + what to do ("Payment for minute 3 didn't go through. Your gear stays until this room is cleared. No more charges."). Never say "transaction failed" without a next step. Wallet copy: "game wallet (test network only)". Payment states: "Paid", "Pending", "Not charged", "Failed".

### 10. Demo conditions
Laptop 1920x1080 browser at 100% zoom, screen recording at 1080p; two browser profiles side by side for renter and owner (or two machines). Network: hotel/home Wi-Fi; recorded fallback video ready. Text legible at 1080p recording (min 16 px UI text).

### 11. Component inventory
UI library: none (plain React + CSS variables for tokens). Custom components in `apps/web/src/ui/components/`: Button, GearCard, GearIcon, Panel, Select, Slider, StageList, StatusPill. Every panel in every state, with made-up data: `pnpm -F web dev`, then `/?panels=stall` (names in `src/dev/PanelsPage.tsx`; not in the build). Game HUD components in `apps/web/src/game/hud/`.

### 12. Do / Don't
- Do use tokens only (CSS variables / `theme.ts`); no inline hex colors.
- Do keep pixel art at integer scale with nearest-neighbor filtering.
- Do pair every status color with a word or icon.
- Do ship empty/loading/error states with every screen.
- Do keep the payment UI out of the player's way during combat.
- Don't add a UI component library or new fonts without approval.
- Don't show raw errors or stack traces to players.
- Don't block gameplay on network calls.
- Don't animate anything when reduced motion is on, except essential state changes.
- Don't use red/green alone to signal success/failure.

### 13. Design decisions log
| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-13 | Dark theme only, warm torchlight palette | Matches dungeon setting, single theme saves time |
| 2026-12-13 | React overlays + Phaser canvas | Forms easier in DOM; game in canvas |
| 2026-12-13 | Pixelify Sans for UI | Replaced on 2026-12-15 |
| 2026-12-15 | Locare Pixel for menus and game | User report: blurry text. Pixelify Sans read "2" as "8" and "CKB" as "CKG" at menu sizes; canvas text was anti-aliased at 320x180 |
| 2026-12-17 | Menus are drawn panels that belong to the village people, built from a PNG kit | User report: Settings looked like a web form (flat box, blue sliders, white select). React and native inputs stay; only the look and the layout changed |
| 2026-12-17 | Spacing and panel widths count in kit pixels, not CSS pixels | Art, text and gaps share one grid at every screen scaling |
| 2026-12-17 | Hashes and addresses use Locare Pixel too | JetBrains Mono was never shipped, so a smooth system font showed up between pixel text |
| 2026-12-17 | Every light belongs to something that visibly burns or glows; no carried light, no light shafts, no fog, no glow under enemies or warnings | User report: too much light with no clear source |
| 2026-12-17 | Budget shows "At most" (cost + fees) and the receipt shows "Total" (spent + fees) | The player sees the final number without adding it up |
