import { secp256k1 } from '@noble/curves/secp256k1.js'
import { blake2b } from '@noble/hashes/blake2.js'

// Light CKB helpers for Functions (CCC is too heavy for a Worker bundle). Cross-checked against CCC in ckb.test.ts.
export const SECP256K1_BLAKE160 = { code_hash: '0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8', hash_type: 'type' } as const
export const SPORE_V2_TESTNET = { code_hash: '0x685a60219309029d01310311dba953d67029170ca4848a4ff638e57002130a0d', hash_type: 'data1' } as const

type HashType = 'data' | 'type' | 'data1' | 'data2'
export type RpcScript = { code_hash: string; hash_type: HashType; args: string }

const HASH_TYPE: Record<HashType, number> = { data: 0, type: 1, data1: 2, data2: 4 }
const PERSONAL = new TextEncoder().encode('ckb-default-hash')

export const fromHex = (h: string) => Uint8Array.from(h.replace(/^0x/, '').match(/../g) ?? [], (b) => parseInt(b, 16))
export const toHex = (b: Uint8Array) => `0x${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`
export const hashCkb = (data: Uint8Array) => blake2b(data, { dkLen: 32, personalization: PERSONAL })

const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b }
const concat = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length } return out }

/** Molecule Script table -> blake2b hash (the lock/type hash used everywhere on CKB). */
/** Molecule-serialized Script (the form Fiber puts in an invoice's udt_script attribute). */
function packScriptBytes(s: RpcScript): Uint8Array {
  const codeHash = fromHex(s.code_hash)
  const args = fromHex(s.args)
  const argsBytes = concat(u32(args.length), args)
  const header = 16
  const total = header + 32 + 1 + argsBytes.length
  return concat(u32(total), u32(header), u32(header + 32), u32(header + 33), codeHash, Uint8Array.of(HASH_TYPE[s.hash_type]), argsBytes)
}
export const packScript = (s: RpcScript): string => toHex(packScriptBytes(s))

export function scriptHash(s: RpcScript): string {
  return toHex(hashCkb(packScriptBytes(s)))
}

export const lockHashFromPubkey = (pubkey: string) =>
  scriptHash({ ...SECP256K1_BLAKE160, args: toHex(hashCkb(fromHex(pubkey)).slice(0, 20)) })

/** Verifies a CCC `signMessage` signature (CKB secp256k1: hash of "Nervos Message:" + message, 65-byte r|s|recid). */
export function verifyCkbMessage(message: string, signature: string, pubkey: string): boolean {
  try {
    const sig = fromHex(signature)
    if (sig.length !== 65) return false
    const digest = hashCkb(new TextEncoder().encode(`Nervos Message:${message}`))
    return secp256k1.verify(concat(sig.subarray(64), sig.subarray(0, 64)), digest, fromHex(pubkey), { format: 'recovered', prehash: false })
  } catch {
    return false
  }
}

/** Compressed secp256k1 public key (0x-hex) of a CKB private key. */
export const ckbPubkey = (privateKey: string) => toHex(secp256k1.getPublicKey(fromHex(privateKey), true))

/** Same output as CCC `SignerCkbPrivateKey.signMessage`: 65 bytes r|s|recid over hashCkb("Nervos Message:" + message). */
export function signCkbMessage(message: string, privateKey: string): string {
  const digest = hashCkb(new TextEncoder().encode(`Nervos Message:${message}`))
  const sig = secp256k1.sign(digest, fromHex(privateKey), { prehash: false, format: 'recovered' })
  return toHex(concat(sig.subarray(1), sig.subarray(0, 1)))
}

/** SporeData molecule table { content_type: Bytes, content: Bytes, cluster_id: BytesOpt } -> cluster id or null. */
export function parseSporeClusterId(dataHex: string): string | null {
  const d = fromHex(dataHex)
  const view = new DataView(d.buffer, d.byteOffset, d.byteLength)
  const total = view.getUint32(0, true)
  const fieldCount = view.getUint32(4, true) / 4 - 1
  if (fieldCount < 3) return null
  const start = view.getUint32(12, true)
  const end = fieldCount > 3 ? view.getUint32(16, true) : total
  if (end - start < 4) return null
  const len = view.getUint32(start, true)
  return toHex(d.subarray(start + 4, start + 4 + len))
}

/** Content bytes of a SporeData molecule table (field 1). */
export function parseSporeContent(dataHex: string): Uint8Array {
  const d = fromHex(dataHex)
  const view = new DataView(d.buffer, d.byteOffset, d.byteLength)
  const start = view.getUint32(8, true)
  const len = view.getUint32(start, true)
  return d.subarray(start + 4, start + 4 + len)
}

export type SporeCell = { sporeId: string; lockHash: string; clusterId: string | null; content: Uint8Array }

type RpcCell = { output: { lock: RpcScript; type?: RpcScript | null }; output_data: string }

async function getCells(rpcUrl: string, searchKey: unknown, limit: number): Promise<RpcCell[]> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'get_cells', params: [searchKey, 'asc', `0x${limit.toString(16)}`] }),
  })
  if (!res.ok) throw new Error(`CKB RPC HTTP ${res.status}`)
  const json = (await res.json()) as { result?: { objects: RpcCell[] }; error?: { message: string } }
  if (!json.result) throw new Error(json.error?.message ?? 'CKB RPC error')
  return json.result.objects
}

const toSporeCell = (cell: RpcCell): SporeCell => ({
  sporeId: cell.output.type!.args,
  lockHash: scriptHash(cell.output.lock),
  clusterId: parseSporeClusterId(cell.output_data),
  content: parseSporeContent(cell.output_data),
})

/** Live Spore cell by id (exact Spore V2 type script), or null. */
export async function fetchSporeCell(rpcUrl: string, sporeId: string): Promise<SporeCell | null> {
  const [cell] = await getCells(rpcUrl, { script: { ...SPORE_V2_TESTNET, args: sporeId }, script_type: 'type', script_search_mode: 'exact' }, 1)
  return cell ? toSporeCell(cell) : null
}

// shortcut: first 100 cells only (no last_cursor paging); fine for demo owners, page if an owner holds more.
/** All Spore cells held by a lock (optionally only one cluster). Uses the indexer directly: CCC findSpores fails to decode some cluster data. */
export async function fetchSporesByLock(rpcUrl: string, lock: RpcScript, clusterId?: string): Promise<SporeCell[]> {
  const cells = await getCells(rpcUrl, { script: lock, script_type: 'lock', script_search_mode: 'exact', filter: { script: { ...SPORE_V2_TESTNET, args: '0x' } } }, 100)
  return cells.map(toSporeCell).filter((s) => !clusterId || s.clusterId?.toLowerCase() === clusterId.toLowerCase())
}
