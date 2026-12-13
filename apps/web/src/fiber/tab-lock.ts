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

const held = new Map<string, Promise<boolean>>()

/** Memoized per identity: a retry in the tab that already holds the lock still gets `true`. */
export function holdTabLock(identity: string): Promise<boolean> {
  let p = held.get(identity)
  if (!p) {
    p = acquireTabLock(identity)
    held.set(identity, p)
    void p.then((ok) => { if (!ok) held.delete(identity) })
  }
  return p
}
