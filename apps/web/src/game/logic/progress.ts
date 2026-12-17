export type StageState = 'done' | 'here' | 'known' | 'dark'
/** Cellar, Forge, Reliquary and the boss hall. */
export const STAGE_COUNT = 4

/** How the map shows every stage when the player stands before `stage`; `best` is the deepest stage ever reached in this browser. */
export const stageStates = (stage: number, best: number): StageState[] =>
  Array.from({ length: STAGE_COUNT }, (_, i) => (i < stage ? 'done' : i === stage ? 'here' : i <= best ? 'known' : 'dark'))

const KEY = 'locare-depth'
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

/** Deepest stage reached so far, 0 for a new player. Saves `stage` when it is a new record. */
export function reachStage(stage: number, storage?: Storage): number {
  try {
    const s = storage ?? localStorage
    const saved = Math.floor(Number(s.getItem(KEY)))
    const best = saved > 0 && saved < STAGE_COUNT ? saved : 0
    if (stage > best) s.setItem(KEY, String(stage))
    return Math.max(best, stage)
  } catch {
    return stage // storage is blocked: the map forgets between runs
  }
}
