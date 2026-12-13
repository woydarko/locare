# Deployments

Judges and teammates read this to reproduce the on-chain demo. Testnet only unless the user explicitly approved mainnet. Never put private keys or seed phrases here.

## Network
| Field | Value |
| --- | --- |
| Chain / ecosystem | Nervos CKB Testnet (Pudge) + Fiber Network testnet |
| Chain ID / cluster | CKB testnet (address prefix `ckt`); Fiber invoice currency `Fibt` |
| RPC URL (public) | https://testnet.ckbapp.dev/ |
| Fallback RPC | https://testnet.ckb.dev/ |
| Block explorer | https://pudge.explorer.nervos.org/ |
| Faucet | https://faucet.nervos.org/ (max 300,000 CKB per address per month) |
| Fiber routing peer | Bottle (public testnet node run by the Fiber team): `/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`, pubkey `0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71` |
| Web + API hosting | Cloudflare Pages project `locare`: https://locare-2mm.pages.dev (first deploy 2026-12-13 19:51 +0700, deployment 823660b1). D1 `locare` id `b7ea1dc8-15ff-413f-8edf-52a572cebd21` (APAC), schema applied (5 tables). |

## Contracts / programs
No custom scripts. Existing deployed scripts used:
| Name | Address / program ID | Deploy tx | Verified on explorer | Source path |
| --- | --- | --- | --- | --- |
| Spore V2 type script | from `@ckb-ccc/spore` testnet predefined config | n/a (deployed by Spore) | n/a | https://github.com/sporeprotocol/spore-contract |
| Cluster V2 type script | from `@ckb-ccc/spore` testnet predefined config | n/a | n/a | same |
| Locare cluster cell | Not created yet | - | - | `tools/mint` |
| Gear Spores (launch set) | Not minted yet | - | - | `tools/mint` |

## Roles and keys (names only)
| Role | Address | Key storage |
| --- | --- | --- |
| Admin / cluster owner (mints gear) | Not created yet | `ADMIN_MINT_PRIVATE_KEY` in builder's local `.env` (burner, testnet) |
| Demo owner 1 / 2 | Not created yet | Browser burner (BrowserStorage) |
| Demo renter | Not created yet | Browser burner (BrowserStorage) |

## Demo state
- Pre-funded wallets: none yet. Faucet requests pending (request in the first hour of Build for admin, owner-1, owner-2, renter-1; each browser identity needs more than 500 CKB to open its channel).
- Seed data already on-chain: none yet (cluster + 3 launch gear Spores planned).
- Reference transactions for the demo script: none yet.

## Spike measurements (2026-12-13 20:12 +0700, hosted https://locare-2mm.pages.dev/?spike, Chrome)
| Measure | Value |
| --- | --- |
| Browser node start (WASM) | about 3.9-4.3 s |
| Channel open to Bottle (500 CKB, public) | about 56 s from openChannel to CHANNEL_READY (both nodes in parallel) |
| Balances on a fresh channel | local 400 CKB / remote 150 CKB (Bottle contributes 250 CKB, 150 spendable on its side) |
| 1 CKB payment renter -> Bottle -> owner (invoice, trampoline, last-hop hint) | Success in 3.7 s, fee 0.005 CKB (0.5%) |
| Owner balance after payment | local 401 / remote 149 CKB (+1 CKB exact) |
| Proof | `sha256(preimage) == payment_hash`: true |
| Spike channel outpoints | A `0x2b5b20f151c9cf2a1380afde4fbd3758ba103dc1f677d5579a1517c28783168100000000`, B `0xaa981dd00dc8694f2d8ae8684d515c025c3d041c5053474cb3c8249e7a258f2500000000` |
| Spike identities | A pubkey `026b9b17...8a278a`, B pubkey `03456543...b2b6` (burners, Claude-in-Chrome profile localStorage) |
- Fallback if RPC or chain is down: recorded full-run video; Armory cached listing for display; game playable without network.

## Frontend config
- Env var names (not values): `VITE_CKB_RPC_URL`, `VITE_BOTTLE_ADDRESS`, `VITE_BOTTLE_PUBKEY`, `VITE_LOCARE_CLUSTER_ID`; server secret `API_KEY_PEPPER`.
- Network switch / add-network prompt tested with a fresh wallet: n/a (burner keys, no wallet extension).
- ABI / IDL committed at: n/a (no custom contracts); DOB content schema in `docs/GDD.md` section 9.

## Known risks (honest list)
- Every payment routes through Bottle, a third-party public node; if it is down or out of liquidity, rentals stop (game still playable).
- Owners earn only while their stall tab is open (no LSP, by design).
- Admin mint key is a single burner key (cluster owner); multisig is post-hackathon.
- Burner keys live in the browser; losing the browser profile loses the testnet funds.
- Rental enforcement is client-side for a single-player game (see SECURITY.md trust assumptions).
