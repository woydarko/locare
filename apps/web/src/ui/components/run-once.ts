/** Runs `action` unless an earlier call with the same flag is still running. A disabled button alone is too late: two fast clicks both arrive before React draws it. */
export async function runOnce(flag: { current: boolean }, action: () => unknown): Promise<void> {
  if (flag.current) return
  flag.current = true
  try { await action() } finally { flag.current = false }
}
