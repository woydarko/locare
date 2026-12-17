import { describe, expect, it } from 'vitest'
import { TUNING } from '../tuning'
import { jagged, swingPose } from './gear-pose'

describe('swingPose', () => {
  it('sweeps from one side of the facing to the other and then rests', () => {
    expect(swingPose('slash', 0)!.deg).toBeLessThan(-90)
    expect(swingPose('slash', 90)!.deg).toBeGreaterThan(70)
    expect(swingPose('slash', 5_000)).toBeNull()
  })
  it('pulls the spear back before the thrust', () => {
    expect(swingPose('thrust', 30)!.reach).toBeLessThan(0)
    expect(swingPose('thrust', 80)!.reach).toBeGreaterThan(8)
  })
  it('is over before the next hit of the same weapon can start', () => {
    expect(swingPose('heavy', TUNING.player.vaultBlade.swingMs)).toBeNull()
    expect(swingPose('thrust', TUNING.gear.stormSpear.swingMs)).toBeNull()
    expect(swingPose('cut', TUNING.gear.emberKeris.swingMs)).toBeNull()
  })
})

describe('jagged', () => {
  it('joins both ends without a gap', () => {
    const line = jagged({ x: 10, y: 10 }, { x: 60, y: -20 }, 5)
    expect(line[0]).toEqual({ x: 10, y: 10 })
    expect(line.at(-1)).toEqual({ x: 60, y: -20 })
    for (let i = 1; i < line.length; i++) expect(Math.max(Math.abs(line[i].x - line[i - 1].x), Math.abs(line[i].y - line[i - 1].y))).toBeLessThanOrEqual(2)
  })
  it('survives two points on the same spot', () => {
    expect(jagged({ x: 5, y: 5 }, { x: 5, y: 5 }, 5).every((p) => Number.isFinite(p.x + p.y))).toBe(true)
  })
})
