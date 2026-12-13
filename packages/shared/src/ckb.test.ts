import { ccc } from '@ckb-ccc/core'
import { packRawSporeData } from '@ckb-ccc/spore/advanced'
import { describe, expect, it } from 'vitest'
import { ckbPubkey, lockHashFromPubkey, parseSporeClusterId, scriptHash, signCkbMessage, verifyCkbMessage } from './ckb'

const client = new ccc.ClientPublicTestnet()
const signer = new ccc.SignerCkbPrivateKey(client, `0x${'11'.repeat(32)}`)

describe('verifyCkbMessage (matches CCC SignerCkbPrivateKey.signMessage)', () => {
  it('accepts a CCC signature and rejects a tampered message or another key', async () => {
    const msg = 'locare:stall:0xabc:100000000:open:0x02aa:1'
    const sig = await signer.signMessage(msg)
    expect(verifyCkbMessage(msg, sig.signature, sig.identity)).toBe(true)
    expect(verifyCkbMessage(msg + 'x', sig.signature, sig.identity)).toBe(false)
    const other = await new ccc.SignerCkbPrivateKey(client, `0x${'22'.repeat(32)}`).signMessage(msg)
    expect(verifyCkbMessage(msg, sig.signature, other.identity)).toBe(false)
  })
})

describe('signCkbMessage', () => {
  it('produces exactly what CCC SignerCkbPrivateKey.signMessage produces', async () => {
    const msg = 'locare:stall:0x01:100000000:open:0x02ab:7'
    const ours = signCkbMessage(msg, `0x${'11'.repeat(32)}`)
    const theirs = await signer.signMessage(msg)
    expect(ours).toBe(theirs.signature)
    expect(ckbPubkey(`0x${'11'.repeat(32)}`)).toBe(theirs.identity)
    expect(verifyCkbMessage(msg, ours, theirs.identity)).toBe(true)
  })
})

describe('lock hashes', () => {
  it('derives the same secp256k1 lock hash as CCC', async () => {
    const pubkey = (await signer.signMessage('x')).identity
    const { script } = await signer.getRecommendedAddressObj()
    expect(lockHashFromPubkey(pubkey)).toBe(script.hash())
  })
  it('hashes an arbitrary script like CCC', () => {
    const s = ccc.Script.from({ codeHash: `0x${'ab'.repeat(32)}`, hashType: 'data1', args: '0x0102030405' })
    expect(scriptHash({ code_hash: s.codeHash, hash_type: 'data1', args: s.args })).toBe(s.hash())
  })
})

describe('parseSporeClusterId', () => {
  it('reads cluster_id from packed SporeData', () => {
    const cluster = `0x${'cd'.repeat(32)}`
    const data = ccc.hexFrom(packRawSporeData({ contentType: 'application/json', content: ccc.bytesFrom('{}', 'utf8'), clusterId: cluster }))
    expect(parseSporeClusterId(data)).toBe(cluster)
  })
  it('returns null for a spore without a cluster', () => {
    const data = ccc.hexFrom(packRawSporeData({ contentType: 'text/plain', content: ccc.bytesFrom('hi', 'utf8') }))
    expect(parseSporeClusterId(data)).toBeNull()
  })
})
