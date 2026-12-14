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

/** On-chain cWBTC (base units) held by a lock script: sums the little-endian amounts of matching UDT cells. */
export async function getCwbtcBalance(lock: unknown): Promise<bigint> {
  const { CWBTC_TYPE_SCRIPT, decodeUdtAmount } = await import('@locare/shared/cwbtc')
  let total = 0n
  let cursor: string | undefined
  for (let page = 0; page < 20; page++) {
    const res = await fetch(CKB_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'get_cells', params: [{ script: lock, script_type: 'lock', filter: { script: CWBTC_TYPE_SCRIPT } }, 'asc', '0x64', ...(cursor ? [cursor] : [])] }),
    })
    const json = (await res.json()) as { result?: { objects: { output_data: string }[]; last_cursor: string }; error?: { message: string } }
    if (!json.result) throw new Error(json.error?.message ?? 'CKB RPC error')
    for (const c of json.result.objects) total += decodeUdtAmount(c.output_data)
    if (json.result.objects.length < 100) return total
    cursor = json.result.last_cursor
  }
  return total
}
