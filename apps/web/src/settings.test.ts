import { describe, expect, it } from 'vitest'
import { defaultSettings, loadSettings, saveSettings } from './settings'

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } }

describe('settings', () => {
  it('has the GDD defaults', () => {
    expect(defaultSettings(false)).toEqual({ master: 1, music: 0.6, sfx: 0.8, shake: 'full', flashes: true, alwaysShowPrompts: false })
  })
  it('turns shake and flashes off for prefers-reduced-motion', () => {
    expect(defaultSettings(true)).toMatchObject({ shake: 'off', flashes: false })
  })
  it('round-trips through storage', () => {
    const store = memory()
    const s = { ...defaultSettings(false), music: 0.2, shake: 'low' as const }
    saveSettings(s, store)
    expect(loadSettings(store, false)).toEqual(s)
  })
  it('falls back to defaults on corrupted storage', () => {
    const store = memory()
    store.setItem('locare-settings', '{not json')
    expect(loadSettings(store, false)).toEqual(defaultSettings(false))
    store.setItem('locare-settings', JSON.stringify({ master: 'loud', shake: 'extreme' }))
    expect(loadSettings(store, false)).toEqual(defaultSettings(false))
  })
})
