# Pixel panels: shared contract

User request (2026-12-17): every menu card (the user showed Settings: flat box, blue browser sliders, white select) must be redesigned to match the pixel game. And the people in the village must open their screen at once; they speak only after the player closes it.

## Idea
Each panel is a thing that belongs to its person in the village: the tinker's workbench (Settings), the blacksmith's weapon rack (Armory, Budget), the merchant's counter and ledger (My Stall), the gatekeeper's stone portal (Join Fiber, Paying minute 1), a paper receipt with a wax seal (Run summary). One common frame, small differences in the header: a sign with the title and a framed portrait of the person.

## Grid
One kit pixel = one font pixel = `var(--px)` = `calc(var(--font-size) / 10)`, always a whole number of device pixels (see `menuFontSize`). Kit art is drawn at 1x and shown at `--px` per pixel with `image-rendering: pixelated`. No rounded corners, gradients, blurs or soft shadows.

## Kit files: apps/web/public/assets/ui/kit/ (PNG, Locare-32 colours, alpha 0 or 255)
| File | Size | 9-slice border | Use |
| --- | --- | --- | --- |
| panel.png | 48x48 | 16 | Main frame: dark planks in an iron frame, rivets, thin gold edge. Quiet centre that tiles |
| paper.png | 48x48 | 16 | Receipt: old paper, torn edge. Dark ink text must read on it |
| sign.png | 64x24 | 12 left/right, 8 top/bottom | Title sign on two short chains |
| portrait.png | 40x40 | none | Frame around a 32x32 portrait |
| face-blacksmith, face-merchant, face-tinker, face-gatekeeper .png | 32x32 | none | Portraits of the people in village/npcs, same clothes and colours |
| card.png, card-hover.png | 32x32 | 8 | Inset slot for one gear item |
| slot-common, slot-uncommon, slot-rare, slot-epic .png | 28x28 | none | Socket behind a gear icon, rarity colour in the metal |
| btn-primary, btn-primary-hover, btn-primary-down, btn-secondary, btn-secondary-hover, btn-secondary-down, btn-disabled .png | 24x20 | 6 | Buttons. Primary gold, secondary iron. Down is 1 px lower |
| btn-close.png, btn-close-hover.png | 20x20 | none | Close cross, the word Esc stays beside it |
| track.png, track-fill.png | 24x8 | 4 | Slider groove and its filled part |
| knob.png, knob-hover.png | 12x14 | none | Slider handle |
| check-off.png, check-on.png | 14x14 | none | Checkbox as a small lever or rune stone |
| field.png | 24x18 | 6 | Number field, select, address box |
| arrow-down.png, arrow-left.png, arrow-right.png | 8x8 | none | Select and steps |
| lamp-open.png, lamp-closed.png | 10x12 | none | Stall status: lit and dark lantern |
| seal.png | 12x12 | none | Authentic: verified on CKB |
| step-done.png, step-now-0..3.png, step-wait.png | 12x12 | none | Join Fiber steps; "now" is a small turning hourglass |
| note.png, alert.png | 32x20 | 8 | Banner frames: hint (gold) and error (red) |
| divider.png | 32x6 | none, repeats | Line between parts |
| coin.png | 10x10 | none | Beside prices |

## Must stay true
- Words, numbers and behaviour do not change. Buttons keep their exact visible text: `My Stall`, `Open`, `Update`, `Close`, `Rent`, `Start run`, `Play again`, `Armory`, `Retry` (the live demo stall script and the demo video use them). Status text keeps the words Open and Closed; `[role=alert]` stays on errors.
- Native inputs, selects, checkboxes and buttons stay native elements (keyboard, screen reader), only restyled. Visible focus ring. Text contrast at least 4.5:1. Works at 390 px width and with prefers-reduced-motion.
- `src/rental`, `src/fiber`, `src/owner`, `functions`: no change.
- Sound files are not in the repository (music only). Never commit `.ogg` files.
