import { describe, expect, it } from 'vitest'
import { ActiveTimer } from './active-timer'

describe('ActiveTimer', () => {
  it('counts only playing time', () => {
    const t = new ActiveTimer(1_000)
    t.tick(16, true); t.tick(16, false); t.tick(16, true)
    expect(t.elapsedMs).toBe(32)
  })
  it('treats a single delta above 1 s (laptop sleep) as 0', () => {
    const t = new ActiveTimer(1_000)
    t.tick(30_000, true)
    expect(t.elapsedMs).toBe(0)
  })
})
