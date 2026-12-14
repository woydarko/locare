import { ckbToShannons, formatCkb, type HexString } from './amounts'

/** Payment asset of a listing. CKB amounts are shannons; cWBTC amounts are base units (8 decimals). */
export type Asset = 'ckb' | 'cwbtc'
export type FiberScript = { code_hash: HexString; hash_type: 'type' | 'data' | 'data1' | 'data2'; args: HexString }

// Testnet cWBTC (https://faucet-cwbtc.ckb.dev/guide.html, Fiber "Pay with cWBTC" tutorial).
export const CWBTC_TYPE_SCRIPT: FiberScript = {
  code_hash: '0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb',
  hash_type: 'type',
  args: '0x9a1086531ed6dc69e0bd44cef5278e03faf3015b31aff60b08fb87663ce8507100000000',
}
export const CWBTC_CELL_DEP = { txHash: '0xbf6fb538763efec2a70a6a3dcb7242787087e1030c4e7d86585bc63a9d337f5f' as HexString, index: '0x0' as HexString }
export const CWBTC_UNIT = 100_000_000n
const MAX_U128 = (1n << 128n) - 1n

/** "0.01" -> base units as hex; rejects more than 8 decimals, non-positive and out-of-u128 values. */
export function cwbtcToHex(value: string): HexString {
  const v = value.trim()
  if (!/^\d+(\.\d{1,8})?$/.test(v)) throw new Error('Enter a positive cWBTC amount with at most 8 decimals.')
  const [whole, fraction = ''] = v.split('.')
  const units = BigInt(whole) * CWBTC_UNIT + BigInt(fraction.padEnd(8, '0'))
  if (units <= 0n || units > MAX_U128) throw new Error('The cWBTC amount must fit a positive 128-bit quantity.')
  return `0x${units.toString(16)}`
}

/** UDT cell data starts with the amount as a little-endian u128. */
export function decodeUdtAmount(outputData: string): bigint {
  if (!/^0x[\da-f]{32}/i.test(outputData)) throw new Error('Invalid UDT cell data.')
  return BigInt(`0x${outputData.slice(2, 34).match(/../g)!.reverse().join('')}`)
}

export function formatCwbtc(units: bigint): string {
  const fraction = (units % CWBTC_UNIT).toString().padStart(8, '0').replace(/0+$/, '')
  return `${units / CWBTC_UNIT}${fraction ? `.${fraction}` : ''}`
}

/** Decimal text ("1.5") to base units for either asset. */
export const toBaseUnits = (asset: Asset, text: string): bigint => (asset === 'cwbtc' ? BigInt(cwbtcToHex(text)) : ckbToShannons(text))
export const formatAmount = (asset: Asset, amount: bigint) => (asset === 'cwbtc' ? formatCwbtc(amount) : formatCkb(amount))
export const ASSET_LABEL: Record<Asset, string> = { ckb: 'CKB', cwbtc: 'cWBTC' }

export const formatAsset = (asset: Asset, amount: bigint) => (asset === 'cwbtc' ? `${formatCwbtc(amount)} cWBTC` : `${formatCkb(amount)} CKB`)

// Per-minute price bounds and step per asset: CKB 0.1-10 in 0.1; cWBTC 0.001-1 in 0.001.
const PRICE: Record<Asset, { min: bigint; max: bigint; step: bigint }> = {
  ckb: { min: 10_000_000n, max: 1_000_000_000n, step: 10_000_000n },
  cwbtc: { min: 100_000n, max: 100_000_000n, step: 100_000n },
}
export const validPrice = (asset: Asset, amount: bigint) => amount >= PRICE[asset].min && amount <= PRICE[asset].max && amount % PRICE[asset].step === 0n
export const isAsset = (v: unknown): v is Asset => v === 'ckb' || v === 'cwbtc'

const bare = (h: string) => h.replace(/^0x/i, '').toLowerCase()
/** Same UDT iff the whole type script matches (the script, not a ticker, identifies the asset). */
export const isUdtOf = (s: FiberScript | null | undefined, udt: FiberScript) =>
  !!s && bare(s.code_hash) === bare(udt.code_hash) && s.hash_type === udt.hash_type && bare(s.args) === bare(udt.args)
