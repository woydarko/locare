import { ccc } from '@ckb-ccc/core'
import { spore } from '@ckb-ccc/spore'
import { parseGearContent } from '@locare/shared/gear'
import { adminSigner } from './common.ts'

const { client, env } = adminSigner()
for await (const found of spore.findSpores({ client, clusterId: env.LOCARE_CLUSTER_ID, limit: 100 })) {
  const content = parseGearContent(ccc.bytesFrom(found.sporeData.content))
  const owner = ccc.Address.fromScript(found.cell.cellOutput.lock, client).toString()
  console.log(found.spore.cellOutput.type!.args, content?.gear, `#${content?.edition}`, owner)
}
