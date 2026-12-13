import { ccc } from '@ckb-ccc/core'
import { spore } from '@ckb-ccc/spore'
import { buildGearContent, GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { adminSigner, parseArgs } from './common.ts'

// Usage: pnpm -F mint gear --gear storm-spear --edition 1 --to ckt1...
const args = parseArgs(process.argv.slice(2))
const gear = args.gear as GearId
if (!Object.hasOwn(GEAR_CATALOG, gear)) throw new Error(`Unknown gear: ${args.gear}`)
const edition = Number(args.edition)
if (!Number.isInteger(edition) || edition < 1) throw new Error('--edition must be a positive integer')
if (!args.to?.startsWith('ckt1')) throw new Error('--to must be a CKB testnet address (ckt1...)')

const { client, signer, env } = adminSigner()
if (!env.LOCARE_CLUSTER_ID) throw new Error('Run `pnpm -F mint cluster` first')
const to = (await ccc.Address.fromString(args.to, client)).script
const { rarity, slot } = GEAR_CATALOG[gear]
const { tx, id } = await spore.createSpore({
  signer,
  to,
  clusterMode: 'clusterCell',
  data: {
    contentType: 'application/json',
    content: ccc.bytesFrom(buildGearContent({ gear, v: 1, rarity, slot, edition }), 'utf8'),
    clusterId: env.LOCARE_CLUSTER_ID,
  },
})
await tx.completeFeeBy(signer)
const txHash = await signer.sendTransaction(tx)
await signer.client.waitTransaction(txHash)
console.log(JSON.stringify({ gear, edition, sporeId: id, to: args.to, txHash }, null, 2))
