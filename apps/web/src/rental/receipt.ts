import type { ReceiptRow } from './session'

async function sha256Hex(hex: string) {
  const d = await crypto.subtle.digest('SHA-256', Uint8Array.from(hex.replace(/^0x/, '').match(/../g) ?? [], (b) => parseInt(b, 16)))
  return `0x${Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('')}`
}

/** Honest receipt (PRD F-10): what was paid, fees, and whether every proof (preimage -> payment hash) checks out. */
export async function summarizeReceipt(rows: ReceiptRow[], pricePerMin: bigint) {
  let paidMinutes = 0, spent = 0n, fees = 0n, allProofsValid = true
  for (const r of rows) {
    if (r.status !== 'paid') continue
    paidMinutes++
    spent += pricePerMin
    fees += r.fee ?? 0n
    if (!r.preimage || !r.paymentHash || (await sha256Hex(r.preimage)) !== r.paymentHash.toLowerCase()) allProofsValid = false
  }
  return { paidMinutes, spent, fees, allProofsValid }
}
