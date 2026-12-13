import { describe, expect, it } from 'vitest'
import { identityName, profileStorageKey } from './identity'

describe('identityName', () => {
  it('keeps case so existing profiles (locare-spike-B) are reachable', () => {
    expect(identityName('?as=spike-B')).toBe('spike-B')
    expect(profileStorageKey('spike-B')).toBe('locare-spike-B')
  })
  it('defaults to main and rejects unsafe names', () => {
    expect(identityName('')).toBe('main')
    expect(identityName('?as=../x')).toBe('main')
  })
})
