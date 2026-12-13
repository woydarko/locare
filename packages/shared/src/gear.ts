export type Rarity = 'uncommon' | 'rare' | 'epic'
export type Slot = 'weapon' | 'trinket'

/** Gear known to the game client (docs/GDD.md section 9). The chain proves identity and ownership; stats live in the client. */
export const GEAR_CATALOG = {
  'ember-keris': { name: 'Ember Keris', rarity: 'rare', slot: 'weapon', effect: 'Dodging leaves a fire trail' },
  'storm-spear': { name: 'Storm Spear', rarity: 'epic', slot: 'weapon', effect: 'Every 3rd hit chains lightning' },
  'rattan-ward': { name: 'Rattan Ward', rarity: 'rare', slot: 'weapon', effect: 'Hold to reflect projectiles' },
  'wind-sandals': { name: 'Wind Sandals', rarity: 'rare', slot: 'trinket', effect: 'A second dodge-roll' },
  'lantern-of-echoes': { name: 'Lantern of Echoes', rarity: 'uncommon', slot: 'trinket', effect: 'See attacks coming earlier' },
} as const satisfies Record<string, { name: string; rarity: Rarity; slot: Slot; effect: string }>

export type GearId = keyof typeof GEAR_CATALOG
export type GearContent = { game: 'locare'; gear: GearId; v: 1; rarity: Rarity; slot: Slot; edition: number }

/** DOB content stored in the Spore cell. Key order is fixed so the bytes are deterministic. */
export function buildGearContent(g: Omit<GearContent, 'game'>): string {
  const content: GearContent = { game: 'locare', gear: g.gear, v: g.v, rarity: g.rarity, slot: g.slot, edition: g.edition }
  return JSON.stringify(content)
}

export function parseGearContent(bytes: Uint8Array): GearContent | null {
  let raw: Record<string, unknown>
  try { raw = JSON.parse(new TextDecoder().decode(bytes)) } catch { return null }
  if (!raw || raw.game !== 'locare' || raw.v !== 1) return null
  if (typeof raw.gear !== 'string' || !Object.hasOwn(GEAR_CATALOG, raw.gear)) return null
  const gear = raw.gear as GearId
  if (!Number.isInteger(raw.edition) || (raw.edition as number) < 1) return null
  const { rarity, slot } = GEAR_CATALOG[gear]
  return { game: 'locare', gear, v: 1, rarity, slot, edition: raw.edition as number }
}
