export type PauseEvent = 'pause' | 'resume' | 'run:end'

/** Pause state for a run: Esc/P toggle, auto-pause on hidden/blur (never auto-resume), quit ends the run. */
export function createPauseController(emit: (e: PauseEvent) => void) {
  const c = {
    paused: false,
    toggle() { c.paused = !c.paused; emit(c.paused ? 'pause' : 'resume') },
    onHidden() { if (!c.paused) c.toggle() },
    quit() { c.paused = false; emit('run:end') },
  }
  return c
}
