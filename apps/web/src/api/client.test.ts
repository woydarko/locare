import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, setApiKey, setReRegister } from './client'

afterEach(() => vi.unstubAllGlobals())

describe('api client 401 recovery', () => {
  it('re-registers once on 401 UNAUTHORIZED and retries with the new key', async () => {
    const auths: (string | null)[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const a = (init.headers as Record<string, string>).Authorization ?? null
      auths.push(a)
      return a === 'Bearer old'
        ? Response.json({ error: { code: 'UNAUTHORIZED', message: 'Unknown API key.' } }, { status: 401 })
        : Response.json({ heartbeatAt: 1, requests: [] })
    }))
    setApiKey('old')
    setReRegister(async () => { setApiKey('new'); return 'new' })
    expect(await api.inbox()).toEqual({ heartbeatAt: 1, requests: [] })
    expect(auths).toEqual(['Bearer old', 'Bearer new'])
  })
})
