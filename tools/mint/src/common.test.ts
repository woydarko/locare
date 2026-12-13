import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertTestnetUrl, parseArgs } from './common.ts'

test('assertTestnetUrl accepts only the public testnet RPCs', () => {
  assert.equal(assertTestnetUrl('https://testnet.ckbapp.dev/'), 'https://testnet.ckbapp.dev/')
  assert.equal(assertTestnetUrl('https://testnet.ckb.dev'), 'https://testnet.ckb.dev')
  assert.throws(() => assertTestnetUrl('https://mainnet.ckbapp.dev/'))
  assert.throws(() => assertTestnetUrl('http://testnet.ckbapp.dev/'))
})

test('parseArgs reads --key value pairs', () => {
  assert.deepEqual(parseArgs(['--gear', 'storm-spear', '--edition', '2']), { gear: 'storm-spear', edition: '2' })
})
