# Architecture

## System purpose
Locare is a browser game (see `docs/GDD.md`) plus a rental marketplace (see `docs/PRD.md`). Players rent gear that exists as Spore DOB items on CKB testnet. Rent is paid per minute over Fiber. **Every player runs a Fiber node inside the browser (WASM)** and opens one channel to **Bottle**, the public Fiber testnet node operated by the Fiber team. Payments go renter -> Bottle -> owner. We run **no Fiber node and no LSP**. Owners earn only while their stall is open (their browser tab is online): the "Buka Lapak" (open stall) model.

Technical constraints:
- Browser Fiber stack proven by the official interactive tutorials: `@fiber-pay/sdk@0.3.1` + `@nervosnetwork/fiber-js@0.10.1` (Fiber v0.10.1 stable), React/Next-style app, Web Workers + SharedArrayBuffer, IndexedDB, WSS to Bottle.
- Pages must be cross-origin isolated: `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- Browser nodes can start connections but cannot accept them, so all payments route through Bottle.
- A new channel uses 500 CKB from the user's on-chain balance (100 CKB reserved for settlement, 400 spendable). Bottle contributes 250 CKB to each new channel (150 spendable on Bottle's side), which gives an owner about 150 CKB of receiving capacity right away (from the encrypted-data tutorial).
- A payment needs the receiver online; an owner who closes the tab cannot be paid, so their listing closes.
- Single builder, 5.5 days. Smallest stack that works; free hosting.

## Stack decisions
| Layer | Selected technology | Reason | Constraints |
| --- | --- | --- | --- |
| Frontend (game) | Phaser 4 + TypeScript | Mature 2D engine with arcade physics, tilemaps, pixel-art mode, input and audio | Keep scenes small |
| Frontend (menus/overlays) | React 19 + Vite | Forms (onboarding, Armory, Stall) are simpler in DOM; Vite handles WASM/ESM | Overlay must not steal keyboard focus during a run |
| Fiber client | `@fiber-pay/sdk@0.3.1` (browser entry) + `@nervosnetwork/fiber-js@0.10.1`, exact versions, with the npm override used in the tutorials | Same stack as the official tutorials (connect, channel, multi-hop invoice, hold invoice) | Needs COOP/COEP; one node per browser profile; only one active tab per identity |
| CKB client | `@ckb-ccc/core`, `@ckb-ccc/spore` | Read Spore/Cluster cells, balances; admin mint tool | Spore V2 needs CoBuild witness for mint (handled by CCC) |
| Backend/API | Cloudflare Pages Functions (TypeScript) | Free tier, same origin as the static site, no server to run | Stateless functions; short requests only (polling, no WebSocket) |
| Database | Cloudflare D1 (SQLite) | Free tier, SQL schema, same platform | Eventual consistency is fine for listings |
| Authentication | No accounts. Device API key issued at first contact; owner actions signed with the owner's CKB key; payment proof = invoice + preimage | Players stay anonymous; ownership proven on-chain; payments proven cryptographically | Burner keys live in the browser (testnet only) |
| Fiber routing peer | Bottle (`/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`, pubkey `0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71`) | Public, auto-accepts channels, contributes inbound liquidity | Operated by a third party; if down, rentals stop (game still playable) |
| CKB data | Public testnet RPC `https://testnet.ckbapp.dev/` (fallback `https://testnet.ckb.dev/`) | Used directly from the browser in the tutorials | Community-run; may be unstable |
| Hosting | Cloudflare Pages (static + Functions + D1), `_headers` file sets COOP/COEP | Free, HTTPS, one origin | Proposal - needs approval (needs a free Cloudflare account) |

## System boundaries
- **Client (browser) owns**: game simulation and rendering; burner identity (Fiber key + CKB key) in local storage; the browser Fiber node; opening/closing its channel to Bottle; for renters, paying invoices; for owners, creating invoices on request while the stall is open; verifying payment proofs for receipts.
- **API owns**: listings (price, status, owner Fiber pubkey, last-seen heartbeat); rental sessions and minute ticks; relaying "invoice needed" requests from renters to owners and invoices back; verifying tick proofs (invoice signed by the listed owner + preimage hashes to the payment hash) and storing them; checking on-chain that a listed gear item is still held by the owner.
- **Bottle (external)**: forwards payments between channels, earns routing fees, contributes inbound liquidity to new channels.
- **CKB testnet**: gear identity and ownership (Spore DOB in the Locare cluster), channel funding/settlement transactions.
- **Out of scope**: running any Fiber node or LSP; item sale/transfer; custom CKB scripts; mainnet; Lightning (CCH); custody of user funds (the API never holds money or keys).

### On-chain / off-chain split
| Data | Where | Why |
| --- | --- | --- |
| Gear identity, ownership, authenticity | On-chain (Spore DOB in Locare cluster) | Needs trust; anyone can verify |
| Rent payments | Fiber channels via Bottle (off-chain) | Micropayments per minute |
| Prices, stall status, heartbeats, rentals, tick proofs | Off-chain (D1) | Changes often; proofs are self-verifying |
| Game state, scores, deepest stage reached | Browser localStorage | Single-player; no value at stake |

### Chain configuration
- CKB Testnet (Pudge), address prefix `ckt`, explorer https://pudge.explorer.nervos.org/, faucet https://faucet.nervos.org/ (max 300,000 CKB per address per month).
- Scripts used (no custom scripts): default secp256k1 lock, Spore V2 and Cluster V2 type scripts (testnet config from `@ckb-ccc/spore`), Fiber funding/commitment locks (used by the Fiber nodes).
- Fiber testnet invoices: `currency: 'Fibt'`, prefix `fibt`.

## Request and data flow

### A. Onboarding (PRD F-04)
1. Client creates (or restores) a profile `{ fiberKey, ckbKey, identifier }` in localStorage and starts `FiberBrowserNode` (testnet, empty bootnodes), as in the tutorials.
2. Client derives the funding address from `default_funding_lock_script` and shows it with a faucet link; polls `get_cells_capacity` every 5 s.
3. (All Fiber code is loaded by dynamic import only when the user opens Armory, Stall or onboarding; Play with the base kit never loads it.) Client `connectPeer(Bottle)`; reuses an existing channel to Bottle if found, otherwise `openChannel({ pubkey: Bottle, funding_amount: 500 CKB, public: true })`; polls `listChannels()` until `CHANNEL_READY` (up to about 1 min).
4. Client registers its Fiber pubkey with `POST /api/devices` and receives a device API key.

### B. Owner opens a stall (F-08)
1. Client reads Spore cells in the Locare cluster whose lock equals the owner's CKB lock (CCC indexer query).
2. Owner sets price and toggles Open; client signs `{ sporeId, price, status, fiberPubkey, nonce }` with the owner CKB key; API verifies the signature and the on-chain owner, stores the listing.
3. While Open, the owner client sends a heartbeat and fetches pending invoice requests: `GET /api/owner/inbox` every 2 s (one request does both). A listing whose last heartbeat is older than 15 s is shown as Closed and cannot be rented.

### C. Rental minute tick (F-06, F-07)
1. Renter `POST /api/rentals { sporeId, maxMinutes }` -> API checks the listing is Open (fresh heartbeat), re-checks on-chain ownership, stores the rental with the price at start.
2. At run start and after each 60 s of active play, renter `POST /api/rentals/:id/ticks { minute }` -> API stores an invoice request for the owner.
3. Owner client picks the request from its inbox, calls `node.newInvoice({ amount, currency: 'Fibt', payment_preimage: <random 32 bytes>, hash_algorithm: 'sha256', allow_trampoline_routing: true, expiry: '0x258' (10 min), description: 'Locare <rentalId> min <n>' })`, and posts `{ invoice, lastHop }` to `POST /api/owner/invoices`. `lastHop` = Bottle pubkey + the owner's channel outpoint + fee/expiry values, as in the encrypted-data tutorial, so a fresh owner channel does not need to wait for gossip.
4. Renter polls `GET /api/rentals/:id/ticks/:n` (every 1 s, max 10 s) until the invoice is ready, validates it with `node.parseInvoice` (amount, currency, payee pubkey matches the listing), then `node.sendPayment({ invoice, trampoline_hops: [Bottle], max_fee_amount: <budgeted fee> , last-hop hint })` and `waitForPayment`.
5. On `Success`, the renter posts `{ paymentHash, preimage }` to `POST /api/rentals/:id/ticks/:n/proof`. API checks that `paymentHash` equals the hash the owner posted for that tick and that `sha256(preimage)` equals it, then stores the tick as Paid. Gear grace applies only after at least one minute is paid; a failed first minute never enables the gear. The game enables the gear for the next 60 s of active play plus a 20 s grace (GDD section 10). The proof (invoice + preimage) is itself the receipt.
6. Owner's stall shows earnings from its own `listChannels()` balance changes and from the API tick list.

### D. Gear minting (F-11)
Admin CLI (`tools/mint`, Node) with an admin burner key: create the Locare cluster once (`createSporeCluster`), then `createSpore` with `clusterId` and DOB content JSON (GDD section 9) to each owner address. Tx hashes go into `docs/hackathon/DEPLOYMENTS.md`.

### Failure behavior
| Failure | Behavior |
| --- | --- |
| Owner closes tab | Heartbeat stops; listing Closed after 15 s; an active rental's next tick gets no invoice in 15 s -> tick fails -> gear fades after the room; renter is never charged for that minute |
| Invoice not ready within 15 s | Tick fails (as above); no payment attempted |
| Payment fails (route, liquidity, Bottle down) | One immediate retry; then tick fails; gear fades after the room |
| Owner receiving capacity used up (~150 CKB per fresh channel) | Payment fails; stall shows "Receiving full: move funds or reopen channel" |
| Bottle offline | Armory shows "Rentals unavailable"; game playable with base kit |
| CKB RPC down | Armory shows cached listings for display; new rentals blocked |
| Two tabs with the same identity | Second tab shows "Locare is open in another tab" (node storage is single-writer) |

## Interfaces
All JSON over HTTPS on the same origin. Errors: `{ "error": { "code": "UPPER_SNAKE", "message": "..." } }`. Amounts are strings in shannons.

| Method & path | Caller | Request | Response | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/devices` | Client | `{ fiberPubkey }` | `{ apiKey }` | `BAD_PUBKEY`, `RATE_LIMITED` |
| `GET /api/gear` | Anyone | - | `[{ sporeId, gearId, rarity, pricePerMin, status, ownerFiberPubkey }]` (status from heartbeat) | `CHAIN_UNAVAILABLE` |
| `PUT /api/stalls/:sporeId` | Owner (apiKey + CKB signature) | `{ pricePerMin, status, fiberPubkey, nonce, ownerPubkey, signature }` (signature = CCC `signMessage` over `locare:stall:<sporeId>:<pricePerMin>:<status>:<fiberPubkey>:<nonce>`) | listing | `NOT_OWNER`, `NOT_LOCARE_GEAR`, `INVALID_PRICE`, `BAD_SIGNATURE`, `STALE_NONCE` |
| `GET /api/owner/inbox` | Owner (apiKey) | - | heartbeat ack + `[{ requestId, rentalId, minute, amount }]` | - |
| `POST /api/owner/invoices` | Owner (apiKey) | `{ requestId, invoice, paymentHash, lastHop }` | `{ ok }` | `UNKNOWN_REQUEST`, `INVOICE_MISMATCH` |
| `POST /api/rentals` | Renter (apiKey) | `{ sporeId, maxMinutes, asset, pricePerMin }` (the terms the renter saw) | `{ rentalId, asset, pricePerMin, maxCost, ownerFiberPubkey }` | `NOT_RENTABLE`, `OWNER_OFFLINE`, `PRICE_CHANGED`, `OWNER_CHANGED` |
| `POST /api/rentals/:id/ticks` | Renter (apiKey) | `{ minute }` | `{ requestId }` | `BUDGET_REACHED`, `OWNER_OFFLINE` |
| `GET /api/rentals/:id/ticks/:n` | Renter (apiKey) | - | `{ status, invoice?, paymentHash?, lastHop? }` | `NOT_FOUND` |
| `POST /api/rentals/:id/ticks/:n/proof` | Renter (apiKey) | `{ paymentHash, preimage }` | `{ status: "paid" }` | `BAD_PROOF` |
| `GET /api/stalls/me/earnings` | Owner (apiKey) | - | ticks with status | - |
| `GET /api/health` | Anyone | - | `{ api, db }` | - |

The API validates owner invoices by decoding them (amount, currency `Fibt`, payee pubkey = listing's `ownerFiberPubkey`, payment hash). If decoding the Fiber invoice format server-side is not practical in a Worker, the renter performs this check with `node.parseInvoice` before paying and the API checks only the preimage/hash pair (decided in spike S-4).

## Project structure (proposal)
```
apps/web/            Vite + React + Phaser client (Cloudflare Pages)
  src/game/          Phaser scenes, entities, tuning.ts
  src/ui/            React overlays: Title, Armory, Budget, Stall, Onboarding, Summary
  src/fiber/         browser node setup, channel to Bottle, invoices, payments, rental client
  src/chain/         CCC reads: gear in cluster, ownership, balances
  public/_headers    COOP/COEP headers
  public/assets/     pixel art, audio (+ LICENSES.md)
  functions/api/     Cloudflare Pages Functions (API routes)
  schema.sql         D1 schema
packages/shared/     API contract types, gear catalog ids
tools/mint/          cluster + gear mint scripts (CCC, Node)
docs/                PRD, GDD, bundle docs, hackathon/
```
Package manager: pnpm workspaces.

## Operations
- Environments: `local` (`wrangler pages dev` serving Vite build + Functions + local D1, testnet + Bottle) and `demo` (Cloudflare Pages project). No production.
- Configuration: public `VITE_*` vars at build time; API secrets as Cloudflare secrets (names in SECURITY.md).
- Deployment: `wrangler pages deploy` (or Git integration). Walking skeleton deploy target: 2026-12-15 17:00 +0700.
- Rollback: Cloudflare Pages keeps previous deployments; promote the previous one.
- Logs: Cloudflare Functions logs (`wrangler pages deployment tail`); one line per request and per tick state change; no keys or preimages logged before the tick is final.
- Monitoring: `/api/health` + a manual Bottle connect check before every rehearsal.
- Scale limits: free-tier request limits are far above demo needs; polling intervals chosen to stay low (owner 2 s, renter 1 s only while waiting).

## Feasibility spikes (Phase 3, first tasks, time-boxed)
| ID | Question | Pass condition | Time box | Fallback |
| --- | --- | --- | --- | --- |
| S-1 | Renter browser node pays an owner browser node through Bottle with an invoice + last-hop hint, from our own app | Two browser profiles, 1 CKB invoice paid, owner balance increases, renter gets preimage | 3 h | Use the multi-hop tutorial project as the base and adapt; worst case pay Bottle-hosted invoices only |
| S-2 | Owner and renter on two machines or two browser profiles at once, each with its own identity and channel | Both nodes run simultaneously; payments in both directions work | 1 h | Run owner in a second browser (Firefox vs Chrome) |
| S-3 | Bottle behavior: auto-accept, 250 CKB contribution, routing fees per payment | Measured numbers recorded in DEPLOYMENTS.md | 1 h | Price minutes to cover fees; restore liquidity by reverse payment |
| S-4 | Cloudflare Pages: COOP/COEP via `_headers` + Functions + D1; WASM worker loads; Fiber invoice decode possible in a Worker | Deployed hello-world node connects to Bottle from the hosted URL | 2 h | Host static on Vercel (headers in `vercel.json`) and API on Vercel Functions + Upstash, or check invoice on the client only |
| S-5 (optional) | Keysend through Bottle to a third-party pubkey with `custom_records` | Keysend arrives at owner | 1 h | Keep invoice relay (current design) |

## Decisions and unknowns
Confirmed (user): name Locare; option 1 "Buka Lapak" (owner online, no LSP, no paid server); testnet deploys pre-approved; 2D pixel art; solo.
Proposals - need approval: Phaser 4 + React + Vite; Cloudflare Pages + Functions + D1 (free); burner keys in the browser.
Unknowns: spikes S-1..S-5; Bottle uptime during the demo window; routing fee size per 1-minute payment.
Roadmap (not in this hackathon): Hosted LSP so owners earn while offline; atomic gear sales with an HTLC lock.
