import { ccc } from '@ckb-ccc/core'
import { fetchSporesByLock } from '@locare/shared/ckb'
import { parseGearContent } from '@locare/shared/gear'
import { adminSigner, parseArgs } from './common.ts'

// Usage: pnpm -F mint run list --owner ckt1...   (lists Locare gear held by that address)
const args = parseArgs(process.argv.slice(2))
const { client, env } = adminSigner()
const lock = (await ccc.Address.fromString(args.owner, client)).script
const spores = await fetchSporesByLock(env.CKB_RPC_URL || 'https://testnet.ckbapp.dev/', { code_hash: lock.codeHash, hash_type: lock.hashType as 'type', args: lock.args }, env.LOCARE_CLUSTER_ID)
for (const s of spores) {
  const g = parseGearContent(s.content)
  console.log(s.sporeId, g?.gear, `#${g?.edition}`)
}
