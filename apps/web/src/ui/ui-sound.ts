import { uiSfx } from '../game/audio/sound'

/** "Esc", "Back..." and "Close" leave a screen; every other button confirms. */
export const clickSound = (label: string) => (/^\s*(esc|back|close)\b/i.test(label) ? 'ui-back' : 'ui-confirm')

const buttonOf = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button:not(:disabled)') : null)

/** Sounds for every button of the page, now and later, from one set of listeners. Call once. */
export function installUiSound() {
  let hovered: Element | null = null
  document.addEventListener('pointerover', (e) => {
    const b = buttonOf(e)
    if (b && b !== hovered) uiSfx('ui-move')
    hovered = b
  })
  document.addEventListener('click', (e) => { const b = buttonOf(e); if (b) uiSfx(clickSound(b.textContent ?? '')) })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat && document.querySelector('.overlay')) uiSfx('ui-back') })
}
