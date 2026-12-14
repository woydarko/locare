import type { Asset } from '@locare/shared/cwbtc'

export const MAX_MINUTES = 10

// shortcut: fees measured at 1 CKB and 0.01 cWBTC (both 0.5% via Bottle); the floors cover a fixed fee part until the lowest prices are measured live.
const FEE_FLOOR: Record<Asset, bigint> = { ckb: 1_000_000n, cwbtc: 1_000n } // 0.01 CKB, 0.00001 cWBTC

/** Routing-fee reserve per minute, in the payment asset: 1% of the price (Bottle charged 0.5% in the spike) with a floor. */
export const minuteFeeReserve = (pricePerMin: bigint, asset: Asset = 'ckb') => (pricePerMin / 100n > FEE_FLOOR[asset] ? pricePerMin / 100n : FEE_FLOOR[asset])

export const maxCost = (pricePerMin: bigint, minutes: number) => pricePerMin * BigInt(minutes)

/** How many minutes the channel can pay, including the fee reserve, capped at 10 (0 = cannot rent). */
export function maxAffordableMinutes(spendable: bigint, pricePerMin: bigint, asset: Asset = 'ckb'): number {
  const perMinute = pricePerMin + minuteFeeReserve(pricePerMin, asset)
  return Number(spendable / perMinute > BigInt(MAX_MINUTES) ? BigInt(MAX_MINUTES) : spendable / perMinute)
}
