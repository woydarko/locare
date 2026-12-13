import { describe, expect, it } from 'vitest'
import { InputBuffer } from './input-buffer'

describe('InputBuffer', () => {
  it('consumes an action pressed within 120 ms', () => {
    const b = new InputBuffer(120)
    b.push('attack', 1000)
    expect(b.consume('attack', 1100)).toBe(true)
    expect(b.consume('attack', 1100)).toBe(false)
  })
  it('drops an action older than 120 ms', () => {
    const b = new InputBuffer(120)
    b.push('attack', 1000)
    expect(b.consume('attack', 1130)).toBe(false)
  })
})
