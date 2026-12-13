// Dedicated-worker clock for the owner inbox (worker timers are throttled far less than a hidden tab's).
self.onmessage = (e: MessageEvent<{ intervalMs: number }>) => {
  self.postMessage('tick')
  setInterval(() => self.postMessage('tick'), e.data.intervalMs)
}
