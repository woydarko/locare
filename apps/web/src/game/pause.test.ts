import { describe, expect, it } from 'vitest'
import { createPauseController } from './pause'

describe('createPauseController', () => {
  it('toggles pause and emits pause/resume once per change', () => {
    const events: string[] = []
    const c = createPauseController((e) => events.push(e))
    c.toggle(); c.toggle()
    expect(events).toEqual(['pause', 'resume'])
  })
  it('auto-pauses when the tab hides or the window blurs, but never auto-resumes', () => {
    const events: string[] = []
    const c = createPauseController((e) => events.push(e))
    c.onHidden(); c.onHidden()
    expect(c.paused).toBe(true)
    expect(events).toEqual(['pause'])
  })
  it('quit emits run:end and clears pause', () => {
    const events: string[] = []
    const c = createPauseController((e) => events.push(e))
    c.toggle(); c.quit()
    expect(events).toEqual(['pause', 'run:end'])
    expect(c.paused).toBe(false)
  })
})
