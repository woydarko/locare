/** Standard API error shape (ARCHITECTURE.md): { error: { code, message } }. */
export function apiError(code: string, message: string, status: number): Response {
  return Response.json({ error: { code, message } }, { status })
}
