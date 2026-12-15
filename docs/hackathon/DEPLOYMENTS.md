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
| Locare cluster cell ("Locare Gear") | cluster id `0x38327c2b44839cd3620de2c37118df86ebb360d39fe541bf61f97544e247749f` | [0xb13e444e...](https://pudge.explorer.nervos.org/transaction/0xb13e444eac4435e799368ce2e4672c6a624b12153a7f230e846ea953685db63c) | n/a | `tools/mint/src/create-cluster.ts` |
| Storm Spear #1 | spore `0xe24da81cb1f2ce00bf40a8f0b3b5b912ee1a491146f9d97b1e50e0012320d719` | [0xa1e907d1...](https://pudge.explorer.nervos.org/transaction/0xa1e907d141c8b92f62dadcec816fe93f344a991619f70ba837aff2add6594b0a) | n/a | `tools/mint/src/mint-gear.ts` |
| Ember Keris #1 | spore `0x3ffa09e94dd544e5da90241661696d119bafeea09b005cdc11cc736f29fcb00d` | [0xbd866dfa...](https://pudge.explorer.nervos.org/transaction/0xbd866dfa56720339611bb5b5985291631cab4dad16681e3eaaf34d6496c8d86a) | n/a | same |
| Rattan Ward #1 | spore `0xb4f343fbb8b5445097fd37dd65013e321feae5833a003ad54ad8ebec88e6497e` | [0x9ac7ac18...](https://pudge.explorer.nervos.org/transaction/0x9ac7ac1835535f9365e729460738566fdc033bbe54dca4573a48b59c227df793) | n/a | same |
| Wind Sandals #1 | spore `0x49d384dbbd37277433b2565b76f81b00b0bd0790aa6501454be04b2a17ab7c8b` | [0x5241df98...](https://pudge.explorer.nervos.org/transaction/0x5241df98d8e3f1d63d48753702a4c83da92433b37e3788066af34b60cfe086a0) | n/a | same |
| Lantern of Echoes #1 | spore `0x21128050c9d22690b44e11e0f12befd0b2ef184e4c9f5722edcc3c8daaadbc4a` | [0xf04df415...](https://pudge.explorer.nervos.org/transaction/0xf04df415851eaf0eb52adec8b541d4bda995831cfbcff00fd56787c9e1914eaa) | n/a | same |
| Storm Spear #2 | spore `0xdd5805157c347670fb799190d2b9d19812f3bd47f5352e005e317d635e1e1eb8` | [0x623442c2...](https://pudge.explorer.nervos.org/transaction/0x623442c26cd72257259b3c90506a0084ca5f1510a66c3ee520dfb59d9ba234df) | n/a | same |

## Roles and keys (names only)
| Role | Address | Key storage |
| --- | --- | --- |
| Admin / cluster owner (mints gear) | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtev06dffra50hm0zjqshdry023t4dynjcxh8wa6` (funded 10,000 CKB from faucet) | `ADMIN_MINT_PRIVATE_KEY` in `tools/mint/.env` on the builder's machine (gitignored burner, testnet) |
| Demo owner 1 (spike B, holds all 5 gear) | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdkz238yqqsvxdm58sjgjkcmuq82dlg8qc42flhf` | Browser burner (localStorage key `locare-spike-B`) |
| Demo owner 2 (always-on stall test, holds Storm Spear #2) | `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqv5j7uyk8j4ykxuefqjq8gzjqxgfujdlggtnuan5` | Headless Chrome profile `~/.locare-stall` on the builder's machine, run by `tools/stall-keeper/keeper.mjs` (testnet burner, never copy the folder) |
| Demo renter | Not created yet | Browser burner (BrowserStorage) |

## Demo state
- Pre-funded wallets: none yet. Faucet requests pending (request in the first hour of Build for admin, owner-1, owner-2, renter-1; each browser identity needs more than 500 CKB to open its channel).
- Seed data already on-chain: Locare cluster + 3 launch gear Spores minted 2026-12-13 23:08 +0700; Wind Sandals and Lantern of Echoes (stretch S1) minted later; all 5 listed above.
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
- Env var names (not values): `VITE_CKB_RPC_URL`, `VITE_LOCARE_CLUSTER_ID` (defaults in code); Functions vars in `wrangler.toml` `[vars]`: `CKB_RPC_URL`, `LOCARE_CLUSTER_ID`; server secret `API_KEY_PEPPER`.
- Known issue: CCC `spore.findSpores({ clusterId })` throws `table: invalid buffer size, expected 0, but got 64` on testnet; Locare reads Spores through the indexer (`get_cells`) with `@locare/shared/ckb` instead.
- Network switch / add-network prompt tested with a fresh wallet: n/a (burner keys, no wallet extension).
- ABI / IDL committed at: n/a (no custom contracts); DOB content schema in `docs/GDD.md` section 9.

## Known risks (honest list)
- Every payment routes through Bottle, a third-party public node; if it is down or out of liquidity, rentals stop (game still playable).
- Owners earn only while their stall tab is open (no LSP, by design).
- Admin mint key is a single burner key (cluster owner); multisig is post-hackathon.
- Burner keys live in the browser; losing the browser profile loses the testnet funds.
- Rental enforcement is client-side for a single-player game (see SECURITY.md trust assumptions).

## Golden path run 2026-12-13 23:45 +0700

Renter spike-A -> Bottle -> owner spike-B, Storm Spear 1 CKB/min: 2 minutes paid live, fee 0.005 CKB per minute (0.5%), proofs verified. Owner earnings 2 CKB.

## Channel close run 2026-12-14 12:30 +0700

spike-A cooperative close: refund tx [0x738fb715...](https://pudge.explorer.nervos.org/transaction/0x738fb71598d71bdb849469a64ad8b7b7bb550f01ccf1b65946cf4a08e8b09db2), 496.985 CKB back to A. The node never reported a shutdown hash; the tx was found by hand from spike-A's address transactions on chain (the one that spent the channel funding outpoint), so the UI shows "no hash" in that case. New spike-A channel outpoint 0x8b7f98215c9a783039a2d211f6b4c05b045e7783bb1f9e7811fc09f1bc561f2c00000000 (local 400 / remote 150).

## S6 keysend spike 2026-12-14 15:44 +0700

A -> Bottle -> B keysend of 0.1 CKB with custom_records {0x1000: "locare:rental:spike:min1"} via trampoline + last-hop hint: Success in 1.36 s (hash 0xd3e31c4d...3c7a). Findings: custom_records keys must be 0-65535; the payer's payment result does not echo the records; the browser WASM node does not implement list_payments, so a browser payee cannot read the record. Keysend preimages are chosen by the payer, so they cannot prove payment of an owner-issued hash. Verdict: keep the invoice relay; keysend + records is a roadmap item once WASM exposes received payments.

## Remote D1 migration 2026-12-14 15:44 +0700

Additive only: ALTER TABLE stalls/rentals ADD COLUMN asset TEXT NOT NULL DEFAULT 'ckb' CHECK (asset IN ('ckb','cwbtc')). Existing rows read as ckb.

## S4 cWBTC run 2026-12-14 18:10 +0700

Faucet gave spike-A and spike-B 100 cWBTC each; both balances read with `CWBTC_TYPE_SCRIPT`, so the type script args match the faucet cells. cWBTC channels to Bottle (10 cWBTC each, ready in about 67 s): A outpoint 0x062c0615b3f00ab0a65364fb7e98685b4c39ac6f5f8a2853742ea02c0c79da8c00000000, B outpoint 0x21b6d52e2282501b7acbc333a9823231fd4d94ed8905d4db2ac2cc202db0be4e00000000. Bottle funds 0 cWBTC on its side, so a new owner cannot receive: the first payment failed with TemporaryNodeFailure. B keysent 1 cWBTC to Bottle (fee 0); after that A paid a 0.01 cWBTC invoice to B in 1.2 s, fee 0.00005 cWBTC (0.5%, same rate as CKB). My Stall now sends 1 cWBTC to Bottle when it opens a cWBTC channel, and offers "Send 1 cWBTC to Bottle to receive cWBTC" when the inbound runs out. Live rental: Storm Spear at 0.01 cWBTC/min, minute 1 paid, owner earned 0.01 cWBTC. Storm Spear was set back to 1 CKB/min afterwards.
