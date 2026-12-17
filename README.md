# Locare

Rent dungeon gear by the minute: owners keep their items, renters pay only for the minutes they play, and each minute is a Fiber payment between two browser nodes.

Locare is a 2D pixel-art dungeon game for desktop browsers, built for "Show Me the Use Case: Fiber Network Product Hackathon" (Nervos CKB). Testnet only.

Live: https://locare-2mm.pages.dev

![The village that is the main menu](docs/media/title.png)

*The main menu is a village: the gatekeeper starts a run, the blacksmith opens the Armory, the merchant opens My Stall, the tinker opens Settings.*

![A free run with the base kit, Reliquary room 2 of 6](docs/media/run.png)

The map before each stage:

![The stage map: Cellar cleared, Forge next](docs/media/map.png)

*A free run with the base kit (no rental), third floor.*

![Armory with one Storm Spear open for rent](docs/media/armory.png)

*Armory on the live site. One Storm Spear is open; the others show Closed because their owner's tab was not open.*

![A paid rental: the third Storm Spear hit jumps from the boss to its minions](docs/media/boss.png)

*A paid Storm Spear rental on the live site. A test script played this run and jumped straight to the boss.*

## Problem

- To try a strong item in an online game, a player usually has to buy it or go through risky middlemen. In Indonesia that means escrow accounts ("rekber"), account sharing and "joki", where scams are common.
- Owners of rare items earn nothing from them while they sit idle.
- Per-minute rent is too small for card fees, and a platform would have to hold both the item and the money.

## Solution

- The gear is a Spore DOB on CKB testnet. It stays in the owner's wallet for the whole rental.
- The renter pays one invoice per minute over Fiber. The money goes renter -> Bottle -> owner.
- Every player runs a Fiber node inside the browser (WASM). Bottle is the public testnet node run by the Fiber team.
- The server relays invoices and stores proofs. It never holds money or keys.

The base game (3 floors and a boss) needs no wallet, no funds and no rental.

## How it works

```
renter browser node  ->  Bottle (public Fiber node)  ->  owner browser node
          \                                              /
           \---- Cloudflare Pages Functions + D1 -------/
                 listings, invoice relay, tick ledger
```

1. The owner opens "My Stall". The app reads their Locare gear from CKB, and the owner signs a price with their CKB key.
2. While the stall tab is open it polls the API every 2 s. No heartbeat for 15 s means the listing shows Closed.
3. The renter picks a listing and a budget of up to 10 minutes.
4. At run start, and after each 60 s of active play, the renter requests the next minute.
5. The owner's tab creates an invoice for that minute and posts it to the API.
6. The renter's node checks amount, asset, payee and hash, then pays through Bottle.
7. The renter posts the preimage. The API checks `sha256(preimage) == payment_hash` and marks the minute paid.
8. The run summary lists every minute with its payment hash and status.

If a later minute is not paid, the gear stays until the room is cleared or 20 s pass, then fades. The run continues with the base kit. If the first minute is not paid, the gear never turns on.

## Try it live

Open https://locare-2mm.pages.dev in a desktop browser. It was tested in Chrome and Brave.

### Play for free

Press Play. No setup.

Keys: WASD or arrows to move, J or left click to attack, K or Space to dodge, L or right click for the gear skill, Esc or P to pause.

### Rent gear (renter)

1. A listing must be Open, which means its owner's stall tab is online right now. If everything shows Closed, the demo owner is offline. The demo stall runs unattended in headless Chrome on the builder's laptop (`tools/stall-keeper/keeper.mjs`), so it is open most of the time but not guaranteed. If it is Closed, see the video.
2. Open the Armory and follow onboarding. The app creates a burner wallet in your browser.
3. Send testnet CKB to the shown address from https://faucet.nervos.org/. You need at least 501 CKB.
4. Wait for the channel to Bottle. It took about 56 s in our measurement.
5. Pick a listing, set a budget and start the run.

### Open a stall (owner)

- An owner needs Locare gear in their game wallet. Gear is minted by the project admin, so a new visitor has none. The video shows the owner side.
- With gear: open My Stall, set a price (0.1-10 CKB per minute, or 0.001-1 cWBTC) and press Open.
- Keep the owner window visible. In a background tab one payment took about 15-20 s, and the renter waits only 15 s for the invoice.

### Both roles on one computer

Use two windows side by side with separate identities:

- `https://locare-2mm.pages.dev/?as=owner`
- `https://locare-2mm.pages.dev/?as=renter`

Each `?as=<name>` has its own keys, wallet and channel. The same name cannot run in two tabs. The API allows 5 device registrations per hour per IP.

## Run locally

Needs Node (`.nvmrc` says 24; the recorded checks ran on 26.13.1) and pnpm 12.21.0.

```bash
pnpm install --frozen-lockfile
pnpm -F web build
pnpm -F web exec wrangler d1 execute locare --local --file schema.sql
pnpm -F web exec wrangler pages dev dist --binding API_KEY_PEPPER=local-dev-pepper-at-least-32-characters
```

- Install and build were verified from a clean clone. The last two were checked on 2026-12-14 with `/api/health` and a device registration on a local D1; a browser session was not run. Details in [docs/TESTING.md](docs/TESTING.md) under Results.
- Wrangler prints the local URL. The pepper above is for local use only.
- `vite dev` does not run the API, so use `wrangler pages dev`.
- The local database starts empty. The app still uses CKB testnet and Bottle, but listings appear only after a gear owner opens a stall on your local server.
- Minting your own gear needs your own cluster: the `keygen`, `cluster` and `gear` scripts in `tools/mint` (see `tools/mint/.env.example`). A fresh mint setup was not verified.

Tests and type check:

```bash
pnpm -r test            # 2026-12-17: shared 24/24, web 223/223, tools/mint 2/2
pnpm -F web typecheck
```

## Tech stack

| Part | Choice |
| --- | --- |
| Game | Phaser 4, TypeScript |
| Menus | React 19, Vite |
| Fiber | `@fiber-pay/sdk` 0.3.1, `@nervosnetwork/fiber-js` 0.10.1 (browser WASM node) |
| CKB | `@ckb-ccc/core`, `@ckb-ccc/spore` |
| Gear | Spore V2 DOBs in a Locare cluster |
| API and database | Cloudflare Pages Functions, D1 (SQLite) |
| Tests | Vitest |

No custom CKB scripts.

## Repo layout

```
apps/       web client, API (apps/web/functions), D1 schema
packages/   shared amounts, gear catalog, CKB and cWBTC helpers
tools/      cluster and gear mint CLI
docs/       product, design, security, testing and hackathon docs
```

## What is real and what is limited

| Area | Status |
| --- | --- |
| Browser Fiber nodes | Real on testnet. Every renter and owner runs one. |
| Per-minute payments | Real Fiber payments via Bottle. Measured fee 0.5% for CKB and cWBTC. |
| Gear | Real Spore DOBs on CKB testnet: one cluster, 6 items minted (5 kinds of gear). |
| Listings and tick ledger | Real, on Cloudflare D1. |
| LSP or own server | None. Only Cloudflare Pages, Functions and D1. |
| Owner offline | Owners earn only while the stall tab is open. A closed stall cannot be rented. A hosted LSP is roadmap. |
| Exclusivity | Rentals are shared. Several players can rent one listing at once. |
| Gear effects | Enforced in the client. The server enforces payment order and the 10-minute budget, not gameplay. A modified client could cheat its own run. |
| cWBTC pricing | Works. Bottle funds 0 cWBTC on its side, so an owner first sends 1 cWBTC to Bottle (one button). The separate "send 1 cWBTC" retry button was not run live. |
| Channel close | From Settings. The refund landed on chain in a live run; the later UI timeout fix was not re-run live. |
| Gamepad | Implemented, not tested on real hardware. |
| Trinkets | Wind Sandals and Lantern of Echoes are minted, not yet rented live. |
| Keysend + `custom_records` | Spike only. The product uses the invoice relay. |
| Keys | Burner keys in `localStorage`. Testnet only, never mainnet. |
| Not tested | Owner and renter on two separate machines; fresh-profile onboarding from a new faucet grant in the final build. |

The free base kit is fully playable. Renting is never required.

## Fiber usage

| Step | Call | File |
| --- | --- | --- |
| Start the node | `new FiberBrowserNode`, `start()`, with a cWBTC `udtWhitelist` | [apps/web/src/fiber/node.ts](apps/web/src/fiber/node.ts) |
| Open the channel | `connectPeer(Bottle)`, `openChannel` (500 CKB or 10 cWBTC, public), `listChannels` until `CHANNEL_READY` | [apps/web/src/fiber/channel.ts](apps/web/src/fiber/channel.ts) |
| Owner invoice | `newInvoice` with `allow_trampoline_routing`, 10 min expiry, plus a last-hop hint | [apps/web/src/fiber/invoice.ts](apps/web/src/fiber/invoice.ts) |
| Renter check | `parseInvoice`, then amount, currency `Fibt`, payee, hash and asset | [apps/web/src/rental/live.ts](apps/web/src/rental/live.ts) |
| Renter pays | `sendPayment` with `trampoline_hops: [Bottle]`, `hop_hints`, `max_fee_amount`; `waitForPayment` | [apps/web/src/fiber/payment.ts](apps/web/src/fiber/payment.ts) |
| Minute timing and retry | 60 s of active play per minute, one immediate retry | [apps/web/src/rental/session.ts](apps/web/src/rental/session.ts) |
| cWBTC inbound | keysend `sendPayment` of 1 cWBTC to Bottle | [apps/web/src/fiber/channel.ts](apps/web/src/fiber/channel.ts) |
| Close the channel | `shutdownChannel` (cooperative) | [apps/web/src/fiber/close.ts](apps/web/src/fiber/close.ts) |

### Invoice relay

Browser nodes can dial out but cannot accept connections, so renter and owner never connect to each other. They exchange the invoice over HTTPS:

- `POST /api/rentals/:id/ticks` asks for a minute.
- `GET /api/owner/inbox` is the owner's poll and heartbeat. A Web Worker drives the 2 s timer.
- `POST /api/owner/invoices` posts the invoice and hop hint. The API rejects a hint that does not route via Bottle, and a payment hash that was already used.
- `POST /api/rentals/:id/ticks/:n/proof` stores the preimage.

A fresh owner channel may not be in the renter's gossip data yet. The last-hop hint tells the route how to reach it.

### Why no LSP

There is no shared public LSP for the hackathon; teams run the Fiber service they need. Locare runs a node in every browser and routes through Bottle, so there is no paid server and no custody. The cost: owners must be online to be paid, and if Bottle is down, rentals stop. The game stays playable.

### Why not keysend

We spiked keysend with `custom_records` through Bottle (success in 1.36 s). The browser node has no `list_payments`, so the payee cannot read the record. The payer also chooses the preimage, so it cannot prove payment of an owner-issued hash. Details in [DEPLOYMENTS.md](docs/hackathon/DEPLOYMENTS.md).

### Measured on testnet

| Measure | Value |
| --- | --- |
| Browser node start | about 3.9-4.3 s |
| Open a 500 CKB channel to Bottle | about 56 s |
| 1 CKB payment, renter -> Bottle -> owner | 3.7 s, fee 0.005 CKB |
| Open a 10 cWBTC channel | about 67 s |
| 0.01 cWBTC payment | 1.2 s, fee 0.00005 cWBTC |

Transactions, cluster id and channel outpoints: [DEPLOYMENTS.md](docs/hackathon/DEPLOYMENTS.md).

## Security notes

- Testnet only. Do not put real funds in the browser wallet. Clearing the browser profile loses it.
- No accounts. The API stores only a peppered SHA-256 of each device key.
- Stall changes need a CKB signature, and the API checks on chain that the signer holds the gear.
- The renter's node validates each invoice before paying.
- COOP, COEP and a Content-Security-Policy are set in [apps/web/public/_headers](apps/web/public/_headers).

Threat model and trust assumptions: [docs/SECURITY.md](docs/SECURITY.md).

## AI usage disclosure

- Solo builder working with AI agents.
- Claude Code (Claude Opus 5.5) was the orchestrator.
- T3 Code agent threads: Claude Opus 5.5 as reviewer, Gemini via Antigravity for art direction and sprites.
- Claude Sonnet 5.5 writer agents drafted README, PITCH and SUBMISSION, and Gemini (Antigravity) drafted the first DEMO script; the builder edits them.
- Art is a mix of CC0 pack sprites and AI-generated sprites, listed file by file in LICENSES.md.
- Sound effects, ambience and the village music were generated with ElevenLabs; prompts are in `tools/sfx/generate.mjs` and `tools/sfx/music.mjs`.
- All code was reviewed and understood by the builder.

## Credits and asset licenses

- Sprites: Pixel Art Atlas 1.4M (CC0) and sprites generated for Locare.
- Dungeon and boss music: Juhani Junkala (SubspaceAudio), CC0, from OpenGameArt. Village music: created in collaboration with ElevenLabs. Sound effects and ambience: generated with ElevenLabs. The ElevenLabs files are not CC0 (terms in LICENSES.md). They play on the live site but are not in this repository, so a local build has the dungeon and boss music only.
- Font: Locare Pixel, drawn for this game (`apps/web/src/game/pixel-font.ts`; menu web font built by `tools/font/build-webfont.py`).
- Per-file sources: [apps/web/public/assets/LICENSES.md](apps/web/public/assets/LICENSES.md).

## Docs

- [PRD](docs/PRD.md), [GDD](docs/GDD.md), [Design system](docs/DESIGN_SYSTEM.md)
- [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [Security](docs/SECURITY.md)
- [Code style](docs/CODE_STYLE.md), [Testing](docs/TESTING.md), [Research notes](docs/research/)
- Hackathon: [State](docs/hackathon/STATE.md), [Deployments](docs/hackathon/DEPLOYMENTS.md), [Demo script](docs/DEMO.md), [Pitch](docs/hackathon/PITCH.md), [Submission](docs/hackathon/SUBMISSION.md)

## Team

Solo. GitHub: [woydarko](https://github.com/woydarko). Team name: darko and the other darko.

## License

Code: MIT, see [LICENSE](LICENSE). Art and audio keep their own licenses, listed per file in [LICENSES.md](apps/web/public/assets/LICENSES.md).
