import { describe, expect, it } from 'vitest'
import { TUNING } from './tuning'

describe('TUNING invariants (GDD)', () => {
  it('keeps dodge i-frames inside the dodge', () => {
    const d = TUNING.player.dodge
    expect(d.iFramesStartMs).toBe(50)
    expect(d.iFramesEndMs).toBe(250)
    expect(d.iFramesEndMs).toBeLessThanOrEqual(d.durationMs)
    expect(d.durationMs).toBe(300)
  })
  it('orders boss phase thresholds', () => {
    expect(TUNING.boss.phase2Below).toBe(0.6)
    expect(TUNING.boss.phase3Below).toBe(0.25)
    expect(TUNING.boss.phase2Below).toBeGreaterThan(TUNING.boss.phase3Below)
  })
  it('matches rental timings from the plan', () => {
    expect(TUNING.rental).toEqual({ minuteActiveMs: 60_000, invoiceWaitMs: 15_000, graceMs: 20_000, maxDeltaMs: 1_000 })
  })
})
