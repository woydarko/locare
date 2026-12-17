import { describe, expect, it } from 'vitest'
import { reachStage, stageStates } from './progress'

const store = (value: string | null) => ({ value, getItem() { return this.value }, setItem(_: string, v: string) { this.value = v } })

it('shows what is behind, here, known from earlier runs and still dark', () => {
  expect(stageStates(0, 0)).toEqual(['here', 'dark', 'dark', 'dark'])
  expect(stageStates(1, 2)).toEqual(['done', 'here', 'known', 'dark'])
  expect(stageStates(3, 3)).toEqual(['done', 'done', 'done', 'here'])
})

describe('reachStage', () => {
  it('keeps the record and never lowers it', () => {
    const s = store(null)
    expect(reachStage(0, s)).toBe(0)
    expect(reachStage(2, s)).toBe(2)
    expect(reachStage(0, s)).toBe(2)
    expect(s.value).toBe('2')
  })
  it('ignores a broken record', () => {
    for (const bad of ['x', '-1', '99', 'NaN']) expect(reachStage(1, store(bad))).toBe(1)
  })
  it('works without storage', () => {
    expect(reachStage(1, { getItem() { throw new Error('blocked') }, setItem() {} })).toBe(1)
  })
})
