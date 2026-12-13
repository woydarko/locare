import { FiberBrowserNode, RawKeyCredentialProvider, scriptToAddress } from '@fiber-pay/sdk/browser'
import { Fiber } from '@nervosnetwork/fiber-js'
import type { HexString } from '@locare/shared/amounts'
import { fromHex, type Profile } from './profile'

export type StartedNode = { node: FiberBrowserNode; pubkey: HexString; fundingAddress: string; fundingLock: unknown }

/** Start the WASM Fiber node for this browser profile (no bootnodes; we connect to Bottle explicitly). */
export async function startNode(profile: Profile): Promise<StartedNode> {
  if (!self.crossOriginIsolated) throw new Error('NOT_ISOLATED')
  const node = new FiberBrowserNode({
    network: 'testnet',
    // The SDK's default loader uses a @vite-ignore bare import that fails in the browser; bundle fiber-js explicitly.
    wasmFactory: () => new Fiber() as never,
    credential: new RawKeyCredentialProvider(fromHex(profile.fiberKey), fromHex(profile.ckbKey), profile.identifier),
    nodeConfig: { bootnodes: [] },
  })
  const info = await node.start()
  const fundingAddress = scriptToAddress(info.default_funding_lock_script, 'testnet')
  return { node, pubkey: info.pubkey as HexString, fundingAddress, fundingLock: info.default_funding_lock_script }
}
