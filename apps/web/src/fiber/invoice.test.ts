import { describe, expect, it } from 'vitest'
import { packScript } from '@locare/shared/ckb'
import { CWBTC_TYPE_SCRIPT } from '@locare/shared/cwbtc'
import { validateOwnerInvoice } from './invoice'

const payee = `0x02${'11'.repeat(32)}` as const
const hash = `0x${'aa'.repeat(32)}` as const
const parsed = (over: Record<string, unknown> = {}) => ({
  currency: 'Fibt',
  amount: '0x5f5e100',
  data: { timestamp: '0x0', payment_hash: hash, attrs: [{ payee_public_key: payee }] },
  ...over,
}) as never
const expected = { amount: 100_000_000n, payeePubkey: payee, paymentHash: hash } as const

describe('validateOwnerInvoice', () => {
  it('accepts a matching invoice', () => {
    expect(validateOwnerInvoice(parsed(), expected)).toEqual({ ok: true })
  })

  it('rejects amount off by one shannon, wrong currency, payee or hash', () => {
    const bad = { ok: false, code: 'INVOICE_MISMATCH' }
    expect(validateOwnerInvoice(parsed({ amount: '0x5f5e101' }), expected)).toEqual(bad)
    expect(validateOwnerInvoice(parsed({ currency: 'Fibb' }), expected)).toEqual(bad)
    expect(validateOwnerInvoice(parsed({ data: { timestamp: '0x0', payment_hash: hash, attrs: [{ payee_public_key: `0x03${'22'.repeat(32)}` }] } }), expected)).toEqual(bad)
    expect(validateOwnerInvoice(parsed({ data: { timestamp: '0x0', payment_hash: `0x${'bb'.repeat(32)}`, attrs: [{ payee_public_key: payee }] } }), expected)).toEqual(bad)
  })

  it('matches payee pubkeys with or without 0x (the node reports them bare)', () => {
    const bareAttrs = parsed({ data: { timestamp: '0x0', payment_hash: hash, attrs: [{ payee_public_key: payee.slice(2) }] } })
    expect(validateOwnerInvoice(bareAttrs, expected)).toEqual({ ok: true })
    expect(validateOwnerInvoice(parsed(), { ...expected, payeePubkey: payee.slice(2) as never })).toEqual({ ok: true })
  })

  it('rejects an invoice without an amount', () => {
    expect(validateOwnerInvoice(parsed({ amount: undefined }), expected)).toEqual({ ok: false, code: 'INVOICE_MISMATCH' })
  })

  it('checks the asset: a cWBTC minute needs the cWBTC udt_script, a CKB minute must have none', () => {
    const udt = { udt_script: packScript(CWBTC_TYPE_SCRIPT) }
    const cw = parsed({ data: { timestamp: '0x0', payment_hash: hash, attrs: [{ payee_public_key: payee }, udt] } })
    expect(validateOwnerInvoice(cw, { ...expected, asset: 'cwbtc' })).toEqual({ ok: true })
    expect(validateOwnerInvoice(cw, expected)).toEqual({ ok: false, code: 'INVOICE_MISMATCH' })
    expect(validateOwnerInvoice(parsed(), { ...expected, asset: 'cwbtc' })).toEqual({ ok: false, code: 'INVOICE_MISMATCH' })
    const other = parsed({ data: { timestamp: '0x0', payment_hash: hash, attrs: [{ payee_public_key: payee }, { udt_script: packScript({ ...CWBTC_TYPE_SCRIPT, args: '0x00' }) }] } })
    expect(validateOwnerInvoice(other, { ...expected, asset: 'cwbtc' })).toEqual({ ok: false, code: 'INVOICE_MISMATCH' })
  })
})
