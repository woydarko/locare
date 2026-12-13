import { beforeEach, describe, expect, it } from 'vitest'
import { loadOrCreateProfile } from './profile'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as never
})

describe('loadOrCreateProfile', () => {
  it('creates and then reloads the same profile', () => {
    const a = loadOrCreateProfile('k')
    expect(a.fiberKey).toMatch(/^0x[0-9a-f]{64}$/)
    expect(loadOrCreateProfile('k')).toEqual(a)
  })

  it('throws PROFILE_CORRUPT instead of replacing a damaged profile', () => {
    store.set('k', JSON.stringify({ fiberKey: '0x12', ckbKey: 'nope', identifier: 1 }))
    expect(() => loadOrCreateProfile('k')).toThrow('PROFILE_CORRUPT')
    store.set('k', '{not json')
    expect(() => loadOrCreateProfile('k')).toThrow('PROFILE_CORRUPT')
  })
})
