import { spore } from '@ckb-ccc/spore'
import { adminSigner, writeEnv } from './common.ts'

const { signer, env } = adminSigner()
if (env.LOCARE_CLUSTER_ID) throw new Error(`Cluster already exists: ${env.LOCARE_CLUSTER_ID}`)
const { tx, id } = await spore.createSporeCluster({
  signer,
  data: { name: 'Locare Gear', description: 'Authentic gear for Locare (rent by the minute over Fiber). https://github.com/woydarko/locare' },
})
await tx.completeFeeBy(signer)
const txHash = await signer.sendTransaction(tx)
console.log(`sent ${txHash}, waiting for commit...`)
await signer.client.waitTransaction(txHash)
writeEnv({ LOCARE_CLUSTER_ID: id })
console.log(JSON.stringify({ clusterId: id, txHash }, null, 2))
