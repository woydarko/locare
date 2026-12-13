type Env = { DB: D1Database }

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  let db: 'ok' | 'error' = 'ok'
  try {
    await env.DB.prepare('SELECT 1').first()
  } catch {
    db = 'error'
  }
  return Response.json({ api: 'ok', db })
}
