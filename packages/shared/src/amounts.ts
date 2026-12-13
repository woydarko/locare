export type HexString = `0x${string}`

const SHANNONS_PER_CKB = 100_000_000n
const DECIMALS = 8

/** Parse a CKB amount string ("1.5") into shannons using BigInt only. */
export function ckbToShannons(ckb: string): bigint {
  const value = ckb.trim()
  if (!/^\d+(\.\d+)?$/.test(value)) throw new Error(`Invalid CKB amount: ${ckb}`)
  const [whole, fraction = ''] = value.split('.')
  if (fraction.length > DECIMALS) throw new Error(`CKB amount has more than ${DECIMALS} decimals: ${ckb}`)
  return BigInt(whole) * SHANNONS_PER_CKB + BigInt(fraction.padEnd(DECIMALS, '0'))
}

export function shannonsToHex(v: bigint): HexString {
  if (v < 0n) throw new Error('Amount must not be negative')
  return `0x${v.toString(16)}`
}

export function hexToShannons(h: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/.test(h)) throw new Error(`Invalid hex amount: ${h}`)
  return BigInt(h)
}

/** Format shannons as a CKB decimal string without trailing zeros. */
export function formatCkb(v: bigint): string {
  const sign = v < 0n ? '-' : ''
  const abs = v < 0n ? -v : v
  const whole = abs / SHANNONS_PER_CKB
  const fraction = (abs % SHANNONS_PER_CKB).toString().padStart(DECIMALS, '0').replace(/0+$/, '')
  return `${sign}${whole}${fraction ? `.${fraction}` : ''}`
}
