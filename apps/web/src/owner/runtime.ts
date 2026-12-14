import { api } from '../api/client'
import { createMinuteInvoice } from '../fiber/invoice'
import type { FiberSession } from '../fiber/session'
import { startInboxLoop } from './inbox-loop'

type Listener = (s: { visibilityWarning: boolean; answered: number; error?: string }) => void
let loop: { stop(): void } | null = null
const listeners = new Set<Listener>()

/** Start (once per tab) the owner loop: heartbeat + answer minute-invoice requests. Keeps running while the tab is open. */
export function ensureOwnerLoop(session: FiberSession) {
  loop ??= startInboxLoop(
    {
      fetchInbox: api.inbox,
      createInvoice: (amount, rentalId, minute, asset) => createMinuteInvoice(session.node, amount, rentalId, minute, asset),
      postInvoice: api.postInvoice,
      isHidden: () => document.hidden,
    },
    (s) => listeners.forEach((l) => l(s)),
  )
}
export const onOwnerLoop = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l) } }
