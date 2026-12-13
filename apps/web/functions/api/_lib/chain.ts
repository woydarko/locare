import { fetchSporeCell, type SporeCell } from '@locare/shared/ckb'
import type { Env } from './env'

export type SporeInfo = Omit<SporeCell, 'sporeId'>

/** Live Spore cell by id via the CKB indexer, or null if it no longer exists. */
export const fetchSpore = (env: Env, sporeId: string): Promise<SporeInfo | null> => fetchSporeCell(env.CKB_RPC_URL, sporeId)
