import { afterEach, describe, expect, it, vi } from 'vitest'
import { acquireTabLock } from './tab-lock'

afterEach(() => vi.unstubAllGlobals())

function fakeLocks() {
  const held = new Set<string>()
  return {
    request: (name: string, opts: { ifAvailable: boolean }, cb: (lock: object | null) => Promise<unknown>) => {
      if (held.has(name)) return cb(null)
      held.add(name)
      return cb({ name })
    },
  }
}

describe('acquireTabLock', () => {
  it('grants the first tab and refuses a second tab with the same identity', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() })
    expect(await acquireTabLock('locare-main')).toBe(true)
    expect(await acquireTabLock('locare-main')).toBe(false)
    expect(await acquireTabLock('locare-owner')).toBe(true)
  })
})
