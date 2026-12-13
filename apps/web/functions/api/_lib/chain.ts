import { parseSporeClusterId, parseSporeContent, scriptHash, SPORE_V2_TESTNET, type RpcScript } from './ckb'
import type { Env } from './env'

export type SporeInfo = { lockHash: string; clusterId: string | null; content: Uint8Array }

/** Live Spore cell by id via the CKB indexer (`get_cells`, exact type script), or null if it no longer exists. */
export async function fetchSpore(env: Env, sporeId: string): Promise<SporeInfo | null> {
  const res = await fetch(env.CKB_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'get_cells',
      params: [{ script: { ...SPORE_V2_TESTNET, args: sporeId }, script_type: 'type', script_search_mode: 'exact' }, 'asc', '0x1'],
    }),
  })
  const json = (await res.json()) as { result?: { objects: Array<{ output: { lock: RpcScript }; output_data: string }> } }
  const cell = json.result?.objects[0]
  if (!cell) return null
  return { lockHash: scriptHash(cell.output.lock), clusterId: parseSporeClusterId(cell.output_data), content: parseSporeContent(cell.output_data) }
}
