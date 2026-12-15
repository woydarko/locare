export type Prompt = 'move' | 'attack' | 'dodge'

/** What the HUD shows. RunScene writes it, HudScene draws it every frame; the rental part comes from rentalState. */
export const hud = {
  halfHearts: 0,
  hearts: 0,
  room: '',
  /** Lantern of Echoes hint about the next room. */
  echo: '',
  /** 0..1, or null when there is no boss. */
  boss: null as number | null,
  banner: '',
  paused: false,
  activeMs: 0,
  prompts: { move: true, attack: true, dodge: true } as Record<Prompt, boolean>,
}

export function resetHud(hearts: number) {
  Object.assign(hud, { halfHearts: hearts * 2, hearts, room: '', echo: '', boss: null, banner: '', paused: false, activeMs: 0, prompts: { move: true, attack: true, dodge: true } })
}
