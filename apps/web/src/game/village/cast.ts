import { textWidth } from '../pixel-font'
import type { RunOutcome } from '../scenes/RunScene'

export type Target = 'play' | 'armory' | 'stall' | 'settings'
export type RunResult = RunOutcome['result']
export type Person = {
  id: string
  /** Letter in map.ts; wanderers have a home instead. */
  at?: string
  home?: { x: number; y: number }
  /** Building that belongs to this person: walking up to it or clicking it counts too. */
  building?: string
  open?: Target
  label: string
  /** What somebody without a screen answers. The others speak from AFTER. */
  lines?: string[]
}

export const CAST: Person[] = [
  { id: 'gatekeeper', at: 'g', building: 'G', open: 'play', label: 'Play' },
  { id: 'blacksmith', at: 'k', building: 'A', open: 'armory', label: 'Armory' },
  { id: 'merchant', at: 'm', building: 'M', open: 'stall', label: 'My Stall' },
  { id: 'tinker', at: 't', building: 'K', open: 'settings', label: 'Settings' },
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

/** The screen opens at once; its person speaks when it closes. The gatekeeper speaks when the player wakes up after a run. */
export const AFTER: Record<Exclude<Target, 'play'> | RunResult, string[]> = {
  armory: ['Just looking? Looking is free.', 'The old blade still cuts. Come back any time.', 'Take your time. Steel is patient.'],
  stall: ['Stall open, tab open. That is the whole trick.', 'Your gear stays yours. I just mind the counter.', 'Slow night? Somebody always needs a spear.'],
  settings: ['Better? I only moved one lever.', 'There. Nothing fell off. Good sign.', 'If it hums, that is normal. Mostly.'],
  victory: ['You came back. He did not. Well done.', 'Quiet down there now. Suspiciously quiet.', 'The Warden is out? That is new.'],
  death: ['Back already? He has that effect.', 'I carried you up. You are heavier than you look.', 'Sore? The second try hurts less. Usually.'],
  quit: ['Changed your mind? Wise. Or hungry.', 'The stairs work both ways. Good to know.', 'Left early? The Warden will be hurt.'],
}

/** What a person can say now. `result` is how the last run ended. */
export function linesFor(who: Person, result?: RunResult): string[] {
  if (who.open === 'play') return result ? AFTER[result] : []
  return who.open ? AFTER[who.open] : who.lines ?? []
}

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
