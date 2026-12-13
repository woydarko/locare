import { ccc } from '@ckb-ccc/core'

const CKB_RPC = import.meta.env.VITE_CKB_RPC_URL ?? 'https://testnet.ckbapp.dev/'
let client: ccc.Client | undefined

/** One shared CKB testnet client for the browser. */
export const ckbClient = () => (client ??= new ccc.ClientPublicTestnet({ url: CKB_RPC }))
