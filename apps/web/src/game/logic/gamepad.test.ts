import { describe, expect, it } from 'vitest'
import { padEdges, readPad } from './gamepad'

const pad = (axes: number[], pressed: number[]) => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) })

describe('readPad (standard mapping, GDD section 4)', () => {
  it('maps left stick to move with a dead zone', () => {
    expect(readPad(pad([0.1, -0.1], [])).move).toEqual({ x: 0, y: 0 })
    expect(readPad(pad([1, 0], [])).move).toEqual({ x: 1, y: 0 })
    const m = readPad(pad([0.7, 0.7], [])).move
    expect(Math.hypot(m.x, m.y)).toBeCloseTo(1)
  })
  it('maps X attack, A dodge, B gear skill, Start pause, Back quit', () => {
    expect(readPad(pad([0, 0], [2, 0, 1, 9, 8])).held).toEqual({ attack: true, dodge: true, skill: true, pause: true, quit: true })
    expect(readPad(pad([0, 0], [])).held).toEqual({ attack: false, dodge: false, skill: false, pause: false, quit: false })
  })
  it('reports a press only on the frame the button goes down', () => {
    const a = readPad(pad([0, 0], [2])).held
    expect(padEdges(undefined, a).attack).toBe(true)
    expect(padEdges(a, a).attack).toBe(false)
  })
})
