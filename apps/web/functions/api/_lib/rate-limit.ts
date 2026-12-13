import type { Env } from './env'

/** Fixed-window counter in D1. Returns false when the caller is over the limit. */
export async function rateLimit(env: Env, key: string, limit: number, windowSec: number, nowMs = Date.now()): Promise<boolean> {
  const windowStart = Math.floor(nowMs / 1000 / windowSec) * windowSec
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
     RETURNING count`,
  ).bind(key, windowStart).first<{ count: number }>()
  return (row?.count ?? 1) <= limit
}

export const clientIp = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown'
