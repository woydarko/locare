const CKB_RPC = import.meta.env.VITE_CKB_RPC_URL ?? 'https://testnet.ckbapp.dev/'

/** On-chain capacity (shannons) held by a lock script, via CKB indexer RPC. */
export async function getCapacity(lock: unknown): Promise<bigint> {
  const res = await fetch(CKB_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'get_cells_capacity', params: [{ script: lock, script_type: 'lock' }] }),
  })
  const json = (await res.json()) as { result?: { capacity: string }; error?: { message: string } }
  if (!json.result) throw new Error(json.error?.message ?? 'CKB RPC error')
  return BigInt(json.result.capacity)
}
