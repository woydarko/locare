import { ccc } from '@ckb-ccc/core'
import { adminSigner, readEnv, writeEnv } from './common.ts'

// Creates the admin burner key once (testnet only) and prints its address for the faucet.
if (!readEnv().ADMIN_MINT_PRIVATE_KEY) {
  writeEnv({ ADMIN_MINT_PRIVATE_KEY: ccc.hexFrom(crypto.getRandomValues(new Uint8Array(32))), CKB_RPC_URL: 'https://testnet.ckbapp.dev/' })
  console.log('Created tools/mint/.env with a new admin burner key (gitignored).')
}
const { client, signer } = adminSigner()
const address = await signer.getRecommendedAddress()
const balance = await client.getBalance([(await signer.getAddressObjs())[0].script])
console.log(`Admin address: ${address}`)
console.log(`Balance: ${ccc.fixedPointToString(balance)} CKB`)
