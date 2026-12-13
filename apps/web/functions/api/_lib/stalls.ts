export const HEARTBEAT_FRESH_MS = 15_000

/** A stall is rentable only while open and its owner's tab sent a heartbeat in the last 15 s. */
export const effectiveStatus = (status: string, lastHeartbeatAt: number, now = Date.now()) =>
  status === 'open' && now - lastHeartbeatAt <= HEARTBEAT_FRESH_MS ? 'open' : 'closed'
