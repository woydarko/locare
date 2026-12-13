/**
 * One browser tab per identity: the Fiber node's IndexedDB is single-writer.
 * The lock is held until the tab closes (the callback never settles).
 */
export function acquireTabLock(identity: string): Promise<boolean> {
  return new Promise((resolve) => {
    void navigator.locks.request(`locare-node:${identity}`, { ifAvailable: true }, (lock) => {
      if (!lock) { resolve(false); return Promise.resolve() }
      resolve(true)
      return new Promise<void>(() => {})
    })
  })
}
