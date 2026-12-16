import { describe, expect, it } from 'vitest'
import { runOnce } from './run-once'

describe('runOnce', () => {
  it('drops a second click in the same tick, before React can disable the button', async () => {
    const flag = { current: false }
    let rentals = 0
    let finish = () => {}
    const start = () => { rentals++; return new Promise<void>((r) => { finish = r }) }
    const first = runOnce(flag, start)
    await runOnce(flag, start)
    expect(rentals).toBe(1)
    finish()
    await first
    void runOnce(flag, start)
    expect(rentals).toBe(2)
  })
  it('works again after a failure and passes the error on', async () => {
    const flag = { current: false }
    await expect(runOnce(flag, () => Promise.reject(new Error('offline')))).rejects.toThrow('offline')
    expect(flag.current).toBe(false)
  })
})
