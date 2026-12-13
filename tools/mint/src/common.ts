import { ccc } from '@ckb-ccc/core'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export const ENV_PATH = new URL('../.env', import.meta.url)

export function readEnv(): Record<string, string> {
  if (!existsSync(ENV_PATH)) return {}
  return Object.fromEntries(
    readFileSync(ENV_PATH, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
  )
}

export function writeEnv(values: Record<string, string>) {
  const merged = { ...readEnv(), ...values }
  writeFileSync(ENV_PATH, Object.entries(merged).map(([k, v]) => `${k}=${v}`).join('\n') + '\n')
}

/** Refuse anything that is not CKB testnet: this tool only ever touches test funds. */
export function assertTestnetUrl(url: string): string {
  if (!/^https:\/\/testnet\.(ckbapp|ckb)\.dev\/?$/.test(url)) throw new Error(`Refusing non-testnet RPC URL: ${url}`)
  return url
}

export function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[i + 1] ?? ''
  return out
}

export function adminSigner() {
  const env = readEnv()
  if (!env.ADMIN_MINT_PRIVATE_KEY) throw new Error('Run `pnpm -F mint keygen` first')
  const client = new ccc.ClientPublicTestnet({ url: assertTestnetUrl(env.CKB_RPC_URL || 'https://testnet.ckbapp.dev/') })
  return { client, signer: new ccc.SignerCkbPrivateKey(client, env.ADMIN_MINT_PRIVATE_KEY), env }
}
