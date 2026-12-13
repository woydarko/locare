/** Counts active play only; a single huge delta (laptop sleep, tab freeze) counts as 0 (Review Focus 3). */
export class ActiveTimer {
  elapsedMs = 0
  constructor(private maxDeltaMs: number) {}
  tick(deltaMs: number, playing: boolean) {
    if (playing && deltaMs > 0 && deltaMs <= this.maxDeltaMs) this.elapsedMs += deltaMs
  }
}
