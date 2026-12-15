import { textWidth } from '../pixel-font'

export type Target = 'play' | 'armory' | 'stall' | 'settings'
export type Person = {
  id: string
  /** Letter in map.ts; wanderers have a home instead. */
  at?: string
  home?: { x: number; y: number }
  /** Building that belongs to this person: walking up to it or clicking it counts too. */
  building?: string
  open?: Target
  label: string
  lines: string[]
}

export const CAST: Person[] = [
  { id: 'gatekeeper', at: 'g', building: 'G', open: 'play', label: 'Play', lines: [
    'Down there? Mind the third step.',
    'The blade is free. The bruises too.',
    'The Warden is in. He is always in.',
  ] },
  { id: 'blacksmith', at: 'k', building: 'A', open: 'armory', label: 'Armory', lines: [
    'Rent by the minute. Stop when you like.',
    'Not mine, not yours. Very sharp, though.',
    'Try a spear. The owner will not mind.',
  ] },
  { id: 'merchant', at: 'm', building: 'M', open: 'stall', label: 'My Stall', lines: [
    'Keep your stall open and you earn by the minute.',
    'Gear in a chest earns nothing.',
    'You keep the gear. They pay for the minutes.',
  ] },
  { id: 'tinker', at: 't', building: 'K', open: 'settings', label: 'Settings', lines: [
    'Too loud? I have a lever for that.',
    'Screen shakes too much? Hold this.',
    'Every knob here does something. I think.',
  ] },
  { id: 'board', at: 'N', label: 'Read', lines: [
    'LOST: one boot, left. Third floor.',
    'Gate open all night. Bring your own light.',
    'Please do not feed the Moss Crawlers.',
  ] },
  { id: 'villager-a', home: { x: 200, y: 232 }, label: 'Talk', lines: [
    'My sister rents out a keris. She sleeps in now.',
    'I went in once. Once.',
    'Nice night. Torches all lit and everything.',
  ] },
  { id: 'villager-b', home: { x: 424, y: 250 }, label: 'Talk', lines: [
    'I only came for water. That was noon.',
    'The smith is left, the stall is right.',
    'If the Warden asks, I was never here.',
  ] },
  { id: 'cat', home: { x: 350, y: 262 }, label: 'Pet', lines: ['Mrow.', 'Prrr.', '...'] },
]

/** Breaks a line into rows of at most `max` pixels, at spaces. */
export function wrap(text: string, max: number): string[] {
  const rows: string[] = []
  for (const word of text.split(' ')) {
    const longer = rows.length ? `${rows[rows.length - 1]} ${word}` : word
    if (rows.length && textWidth(longer) <= max) rows[rows.length - 1] = longer
    else rows.push(word)
  }
  return rows
}
