export const MAX_MINUTES = 10

/** Routing-fee reserve per minute: 1% of the price (Bottle charged 0.5% in the spike), at least 1 shannon. */
// shortcut: fee measured only at 1 CKB (0.5%); 0.01 CKB floor covers a fixed fee part until 0.1 CKB is measured live.
export const minuteFeeReserve = (pricePerMin: bigint) => (pricePerMin / 100n > 1_000_000n ? pricePerMin / 100n : 1_000_000n)

export const maxCost = (pricePerMin: bigint, minutes: number) => pricePerMin * BigInt(minutes)

/** How many minutes the channel can pay, including the fee reserve, capped at 10 (0 = cannot rent). */
export function maxAffordableMinutes(spendable: bigint, pricePerMin: bigint): number {
  const perMinute = pricePerMin + minuteFeeReserve(pricePerMin)
  return Number(spendable / perMinute > BigInt(MAX_MINUTES) ? BigInt(MAX_MINUTES) : spendable / perMinute)
}
