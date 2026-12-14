import { describe, expect, it } from 'vitest'
import { BLOCK_SPEED_MULTIPLIER, chainTargets, fireTrailTicks, reflects, stormSpearHit } from './gear-effects'

const e = (id: string, x: number, y = 0) => ({ id, pos: { x, y } })

describe('chainTargets', () => {
  it('picks at most 3 enemies within 60 px, nearest first, excluding the struck one', () => {
    const enemies = [e('struck', 0), e('far', 61), e('a', 50), e('b', 10), e('c', 30), e('d', 40)]
    expect(chainTargets('struck', enemies, 3, 60)).toEqual(['b', 'c', 'd'])
  })
  it('ignores enemies just outside the radius', () => {
    expect(chainTargets('s', [e('s', 0), e('x', 61)], 3, 60)).toEqual([])
  })
})

describe('stormSpearHit', () => {
  it('chains on every 3rd hit while the rental is active', () => {
    let count = 0
    const chains: boolean[] = []
    for (let i = 0; i < 6; i++) { const r = stormSpearHit(count, true); chains.push(r.chain); count = r.count }
    expect(chains).toEqual([false, false, true, false, false, true])
  })
  it('never chains when the rental is not active', () => {
    expect(stormSpearHit(2, false)).toEqual({ count: 0, chain: false })
  })
})

describe('Ember Keris fire trail', () => {
  it('ticks 3 times over 1.5 s for an enemy standing in it', () => {
    expect(fireTrailTicks(1_500, 500)).toBe(3)
  })
})

describe('Rattan Ward', () => {
  const facing = { x: 1, y: 0 }
  const fromAngle = (deg: number) => ({ x: -Math.cos((deg * Math.PI) / 180), y: -Math.sin((deg * Math.PI) / 180) })
  it('reflects a projectile coming 50 degrees off facing, not 70', () => {
    expect(reflects(facing, fromAngle(50))).toBe(true)
    expect(reflects(facing, fromAngle(70))).toBe(false)
  })
  it('does not reflect from behind', () => {
    expect(reflects(facing, { x: 1, y: 0 })).toBe(false) // travelling the same way the shield faces = hits the back
  })
  it('slows movement to 0.6 while blocking', () => {
    expect(BLOCK_SPEED_MULTIPLIER).toBe(0.6)
  })
})
