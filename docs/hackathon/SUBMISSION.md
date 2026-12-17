# Submission: Locare

> **Note to the builder (delete before any use).** CKBoost scores unedited AI text poorly. Every answer in this file is an AI-written draft. Rewrite each one in your own words before you paste it. Keep the numbers and links, change the sentences. Fill every `[fill: ...]` first.

## Where and when

- Platform: CKBoost quest campaign, https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450
- Quests: Registration, Share your project details, Project submission (links only, no attached media)
- Deadline: 2026-12-18 23:59 +00:00 (2026-12-19 06:59 +07:00). No extensions.
- Submit target: 2026-12-18 23:29 +00:00 (2026-12-19 06:29 +07:00)
- Read from CKBoost on 2026-12-17: the answers are Markdown text boxes with a word counter and no visible limit. Links only, no uploads.

## The real form

| Quest | Fields | Facts in this file |
| --- | --- | --- |
| Registration | Display name, Telegram handle, email | Builder fills in |
| Share your project details (15) | 1 Team update, 2 Team name | 3 |
| | 3 Project overview, 4 Problem, 5 Value proposition, 6 Target audience | 1, 2 |
| | 7 Market research and size, 8 Competition, 9 Product-market fit, 10 Validation and traction | 2, `PITCH.md` |
| | 11 User experience, onboarding and go-to-market, 12 Revenue model | 2, 4, 7, `PITCH.md` |
| | 13 Fiber use and system design, 14 Technical implementation and roadmap | 6, 7, working list |
| | 15 Security, regulation and key risks | 6 (Trust limits), `PITCH.md`, `docs/SECURITY.md` |
| Project submission (4) | 1 Project pitch, 2 Demo video, 3 Hosted demo and testing instructions, 4 What works now and what comes next | 1, 5, 4, working list, 7 |

Built with: TypeScript, Phaser, React, Vite, `@fiber-pay/sdk` 0.3.1, `@nervosnetwork/fiber-js` 0.10.1, CCC, Spore, Cloudflare Pages, Functions and D1. License: MIT for code (`LICENSE`); assets per `apps/web/public/assets/LICENSES.md`.

### Challenges (draft)
- Calling `openChannel` right after `connectPeer` failed with "waiting for peer to send Init message". We retry until the peer is ready.
- The SDK's default WASM loader failed in browsers. We pass our own factory.
- A value import pulled the Fiber WASM into the main bundle (18.5 MB). Loading it only when needed brought the main chunk to about 1.9 MB.
- Bottle puts 0 cWBTC on its side of a new cWBTC channel, so a new owner cannot receive. The stall sends 1 cWBTC to Bottle to make room.
- After a channel close, the node never reported the shutdown transaction hash.

### What we learned (draft)
- A browser Fiber node can pay another browser node through a public node, with a last-hop hint.
- A keysend with custom records succeeded, but the WASM node cannot yet list received payments, so the browser payee cannot read them. We kept the invoice relay.
- Spike payments took 1.2 to 3.7 s. With the owner's tab in the background, one took about 15 to 20 s.

## 1. Project summary

Locare is a 2D pixel dungeon game in the browser. A run is designed to last about 3 to 5 minutes (estimate): three floors and a boss. It is fully playable for free.

Players can also rent gear from each other. Each item is a Spore DOB on CKB testnet that stays in the owner's wallet. The renter pays per minute of active play, and each minute is a real Fiber payment: renter's browser node, then Bottle, then the owner's browser node. The owner sets the price and earns while their stall tab is open.

We call this the "Buka Lapak" (open stall) model. There is no LSP and no server of ours beyond a free Cloudflare API and database for listings and the minute ledger.

## 2. Target audience, market research, product-market fit, user acquisition

### Target audience
- **Renters:** casual and mid-core PC and browser players, Indonesia first, then Southeast Asia.
- **Owners:** players and collectors who hold rare items and want income without selling them.

### Market research
This is desk research only. No interviews, survey or outside playtest has been run.

- Games already rent items: Counter-Strike 2 itself lets players rent skins for 7 days ([ProSettings, Nov 2024](https://prosettings.net/blog/cs2-skin-renting-explained/)).
- About 34% of Indonesian players play on PC, and PC games earn about $270 million a year there ([Xsolla, Sep 2025](https://xsolla.com/blog/indonesia-has-a-winning-video-game-market), revenue from Newzoo).
- Indonesia has more than 126 million gamers, the most in Southeast Asia, and is forecast to reach $1.5 billion in player spending by 2030 ([Niko Partners, Aug 2026](https://substack.nikopartners.com/p/7-billion-in-2030-opportunities-in)).
- Players already pay for temporary help. "Joki" boosters need the customer's login, and the account can be blocked ([Dunia Games, Dec 2025](https://duniagames.co.id/amp/discover/article/pro-kontra-jasa-joki-di-game-online/en)).
- Account trades can use "rekber" escrow, often for a fee ([IDN Times, May 2025](https://www.idntimes.com/tech/games/scam-penipuan-jual-beli-akun-game-online-c1c2-01-nzv4h-yj4jrz)), and fraud cases happen ([iNews, Aug 2023](https://www.inews.id/regional/jabar/penipu-modus-jual-beli-akun-game-mobile-legends-kuras-uang-puluhan-juta-korban-di-bandung)).
- Card fees have a fixed part, for example 2.9% + $0.30 ([Stripe pricing](https://stripe.com/pricing)), which does not fit per-minute rent. Our measured Fiber fee was 0.5%.

Limits: the market figures cover all games, not Locare's segment. Indonesia is mostly mobile, and Locare is desktop only today. Our own size estimate, with its assumptions, is in `PITCH.md`.

### Product-market fit
Hypothesis: players who enjoy the free run will pay for a few minutes of rented gear, and enough owners will keep a stall open. **Not tested yet.**

Test plan (targets are proposals):
- 5 outside testers: 3 or more start a second run and rate controls 4/5 or higher.
- The same testers: 3 or more rent once, and 2 of them rent again.
- 3 owners for a week: do they keep stalls open at agreed hours?
- A fresh user gets from faucet to first paid minute in under 5 minutes.

Main risk: a channel takes 500 CKB, while a run costs a few CKB. Testnet faucets hide this.

### User acquisition (proposal)
- A free game with no wallet prompt is the entry point.
- First testers from the CKB and Fiber community, then Indonesian game Discord and Facebook groups and campus clubs.
- Recruit owners first and publish stall hours, so renters do not find closed stalls.

## 3. Team

- Team name: darko and the other darko
- Members: [fill: name], solo builder (product, code, testing). GitHub: `woydarko`
- Contact: [fill]
- Built with AI agents; see section 8.

## 4. Hosted product interface

- Live: https://locare-2mm.pages.dev
- Repo: https://github.com/woydarko/locare
- Tested in desktop Chrome and Brave. Other browsers are not verified.

### How to try it
1. **Free, under a minute to start:** open the link and press Play. No wallet.
2. **Look at rentals:** open the Armory. It does not start a Fiber node.
3. **Rent (needs an open stall):** follow onboarding, fund the shown address from https://faucet.nervos.org/ (a channel uses 500 CKB), wait about a minute for the channel, set a budget, start a run.

If gear shows **Closed**, the owner's tab is not open. That is expected in this model. The demo stall runs unattended in headless Chrome on the builder's laptop (`tools/stall-keeper/keeper.mjs`). It is open most of the time but not guaranteed. If it is Closed, see the video.

Visitors cannot list gear without owning some, and gear is minted by the builder. The video shows the owner side.

## 5. Video demonstration

- Link: [fill]

### What the video shows that the hosted link alone cannot
A judge with one browser and no gear sees only the renter side. The video should show:

1. Two windows, renter and owner, each running its own Fiber node.
2. A channel to Bottle that is already open, shown in Budget.
3. The **owner node receiving**: within a few seconds of each minute, "Can receive" (read from the owner's channel) goes down and "Earned" (from our ledger) goes up.
4. A live `fibt` invoice and payment hash in the browser's network panel.
5. The run summary with each minute's **payment hash** and proof (preimage).
6. **Explorer transactions**: channel funding, channel close refund and the Storm Spear mint.
7. A cWBTC minute, if the running time allows.

Payment hashes from the recorded run: [fill: minute 1], [fill: minute 2].

### On-chain evidence (CKB testnet)
All transactions below returned `committed` from the public testnet RPC again on 2026-12-17. Fiber payments are off-chain and do not appear in the explorer.

| What | Transaction |
| --- | --- |
| Locare cluster | [0xb13e444e...](https://pudge.explorer.nervos.org/transaction/0xb13e444eac4435e799368ce2e4672c6a624b12153a7f230e846ea953685db63c) |
| Mint Storm Spear | [0xa1e907d1...](https://pudge.explorer.nervos.org/transaction/0xa1e907d141c8b92f62dadcec816fe93f344a991619f70ba837aff2add6594b0a) |
| Mint Ember Keris | [0xbd866dfa...](https://pudge.explorer.nervos.org/transaction/0xbd866dfa56720339611bb5b5985291631cab4dad16681e3eaaf34d6496c8d86a) |
| Mint Rattan Ward | [0x9ac7ac18...](https://pudge.explorer.nervos.org/transaction/0x9ac7ac1835535f9365e729460738566fdc033bbe54dca4573a48b59c227df793) |
| Mint Wind Sandals | [0x5241df98...](https://pudge.explorer.nervos.org/transaction/0x5241df98d8e3f1d63d48753702a4c83da92433b37e3788066af34b60cfe086a0) |
| Mint Lantern of Echoes | [0xf04df415...](https://pudge.explorer.nervos.org/transaction/0xf04df415851eaf0eb52adec8b541d4bda995831cfbcff00fd56787c9e1914eaa) |
| CKB channel funding, renter test identity (current) | [0x8b7f9821...](https://pudge.explorer.nervos.org/transaction/0x8b7f98215c9a783039a2d211f6b4c05b045e7783bb1f9e7811fc09f1bc561f2c) |
| CKB channel funding, owner test identity | [0xaa981dd0...](https://pudge.explorer.nervos.org/transaction/0xaa981dd00dc8694f2d8ae8684d515c025c3d041c5053474cb3c8249e7a258f25) |
| cWBTC channel funding, renter | [0x062c0615...](https://pudge.explorer.nervos.org/transaction/0x062c0615b3f00ab0a65364fb7e98685b4c39ac6f5f8a2853742ea02c0c79da8c) |
| cWBTC channel funding, owner | [0x21b6d52e...](https://pudge.explorer.nervos.org/transaction/0x21b6d52e2282501b7acbc333a9823231fd4d94ed8905d4db2ac2cc202db0be4e) |
| Channel close (496.985 CKB back to the renter) | [0x738fb715...](https://pudge.explorer.nervos.org/transaction/0x738fb71598d71bdb849469a64ad8b7b7bb550f01ccf1b65946cf4a08e8b09db2) |

## 6. Technical breakdown

### Parts

| Part | Technology | Job |
| --- | --- | --- |
| Game | Phaser + TypeScript | Combat, 15 room templates, 3 floors, boss |
| Menus | React + Vite | Onboarding, Armory, stall, summary, settings |
| Fiber node | `@nervosnetwork/fiber-js` 0.10.1 (WASM) via `@fiber-pay/sdk` 0.3.1 | In every renter's and owner's browser, loaded only when needed |
| Chain | CCC, Spore V2, testnet RPC | Gear identity and ownership; no custom scripts |
| API | Cloudflare Pages Functions + D1 | Listings, heartbeats, rentals, minute ledger, invoice relay |
| Routing | Bottle, the Fiber team's public testnet node | Forwards every payment |

The pages send COOP `same-origin` and COEP `require-corp`, which the WASM node needs.

### How Fiber is used

```
renter browser node  --channel-->  Bottle  <--channel--  owner browser node
        |                                                        |
        +------------- invoice relay (Locare API) ---------------+
```

1. **Node.** The browser creates a burner identity and starts a Fiber node.
2. **Channel.** `connectPeer(Bottle)`, then `openChannel` with 500 CKB, `public: true` (or 10 cWBTC with `funding_udt_type_script`). An existing channel is reused. We poll `listChannels` until `CHANNEL_READY`. Measured: about 56 s for CKB.
3. **Minute request.** At run start, then after each 60 s of active play, the renter asks the API for the next minute. Menus and pause do not count.
4. **Invoice.** The owner's tab polls every 2 s and calls `newInvoice` with a random preimage, `hash_algorithm: 'sha256'`, `allow_trampoline_routing: true` and a 10 minute expiry. It posts the invoice with a **last-hop hint** (Bottle's pubkey, the owner's channel outpoint, fee rate, expiry delta), so a new channel needs no gossip. The API rejects a hint that does not route via Bottle, and so does the renter before paying.
5. **Check.** The renter's own node parses the invoice and rejects it unless amount, asset, payee pubkey and payment hash match.
6. **Pay.** `sendPayment` with `trampoline_hops: [Bottle]`, `hop_hints`, a fee cap and, for cWBTC, `udt_type_script`; then `waitForPayment`. One immediate retry on failure.
7. **Proof.** The renter gets the preimage and posts it. The API checks that `sha256(preimage)` equals the hash the owner posted. The gear is enabled only after payment succeeds.
8. **Close.** A cooperative channel close from Settings returns the funds on chain.

Keysend is used in one product path: an owner sends 1 cWBTC to Bottle to get inbound capacity.

### Measured on testnet (single runs, not benchmarks)

| Measure | Result |
| --- | --- |
| Browser node start | 3.9 to 4.3 s |
| Channel open to Bottle, 500 CKB | about 56 s |
| 1 CKB payment through Bottle | 3.7 s, fee 0.005 CKB (0.5%) |
| 0.01 cWBTC payment through Bottle | 1.2 s, fee 0.00005 cWBTC (0.5%) |
| CKB minute with the owner tab in the background | about 15 to 20 s |
| Receive capacity of a fresh owner CKB channel | about 150 CKB |

### Ownership and failure rules
- A stall change is signed with the owner's CKB key. The API verifies it and checks that the Spore is still held by that lock. A rental start checks ownership again.
- A listing with no heartbeat for 15 s shows Closed and cannot be rented.
- No invoice in 15 s: the minute fails and nothing is charged.
- A failed payment after the first minute: the gear stays until the room is cleared, for at most 20 s of play.
- The price is fixed at rental start. One rental is at most 10 minutes.

### Trust limits
- Gear effects run in the client. A modified client could cheat its own run. The API enforces payment order and the 10 minute budget, not gameplay.
- The API does not decode Fiber invoices. The renter's node does that check.
- The API holds no money and no keys. It could hide or refuse listings.
- Bottle can refuse to route. Then rentals stop; the game stays playable.
- Burner keys are in browser `localStorage`. Testnet only, never mainnet.

## 7. Roadmap and go-to-market

### Roadmap (order is a proposal, no dates)
1. Hosted LSP, so owners earn while offline.
2. Keysend with records, once the WASM node exposes received payments.
3. Atomic gear sale with an HTLC lock.
4. More games using the same gear DOBs.
5. Wallet connector, so keys leave browser storage.
6. Mobile and touch controls.
7. Mainnet, after a security review and a multisig mint key.

### Go-to-market (proposal)
1. Testnet pilot with 10 to 20 testers and a few owners at set hours.
2. Fix setup time and owner uptime.
3. Add a second game that reads the same Spore cluster.
4. Decide on mainnet only if renters return. Start with Indonesian communities.

Revenue: none today. A platform fee per paid minute is a future option (proposal, not designed).

## 8. AI use and allowance claim

### Disclosure
- Solo builder with AI agents.
- Claude Code (Claude Opus 5.5) as orchestrator.
- T3 Code agent threads: Claude Opus 5.5 as reviewer; Gemini via Antigravity for art direction and sprites.
- Claude Sonnet 5.5 writer agents drafted README, PITCH and SUBMISSION, and Gemini (Antigravity) drafted the first DEMO script; the builder edits them.
- Art: CC0 packs and AI-generated sprites. Music: CC0 pack. Sound effects: generated with ElevenLabs. Sources in `apps/web/public/assets/LICENSES.md`.
- All code was reviewed and understood by the builder. [fill: confirm this is true]
- There is no AI feature in the product.

### Allowance claim
- Amount claimed: [fill: up to $20]
- Spent on: [fill: tool and plan]
- Proof of spend: [fill: receipt link, if asked]

## What is fully working vs mocked or simulated

Source: `docs/TESTING.md` (Results) and `docs/hackathon/DEPLOYMENTS.md`, as of 2026-12-17.

### Working, run live on testnet
- Free run starts with no wallet.
- Browser Fiber nodes and channels to Bottle.
- Gear listing with a signed stall and on-chain ownership check.
- Per-minute rental in CKB: several runs of 1 to 2 minutes, proofs verified. The unattended demo stall has earned 15 CKB in 15 paid minutes.
- The stage map during a rental: 88 s on the map with no charge.
- Storm Spear in paid rentals: the third-hit lightning, and the Vault Warden beaten with it (a test script played and jumped to the boss).
- cWBTC rental: 1 minute paid.
- Cooperative channel close, refund confirmed on chain.
- Cluster and 6 gear items minted (5 kinds).

### Built, not run live
- Fade after a failed payment, and owner closing the stall mid-rental.
- Ember Keris fire trail and Rattan Ward reflect in a paid rental.
- Wind Sandals and Lantern of Echoes rentals.
- "Send 1 cWBTC to Bottle to receive cWBTC" button (the same keysend was run by hand).
- The fix for the channel close screen (the close itself worked).
- Gamepad on real hardware.

### Not tested
- Renter and owner on two machines or two browser profiles. Live runs used two identities on one computer, in one browser or in two.
- A brand new profile funded by a new faucet grant.
- A full human playthrough for difficulty, and outside playtesters.
- Safari and Firefox. Chrome and Brave were used.

### Simulated or limited by design
- No part of the payment path is mocked in the live product. Unit tests mock the node.
- Testnet funds only; nothing has real value.
- Gear supply is minted by the builder.
- "Earned" in the stall comes from proofs that renters post. The money itself is in the owner's channel.
- Owners earn only while the stall tab is open.
- Rentals are shared: several players can rent one item at the same time.
- Gear effects are enforced in the client.

Automated tests on 2026-12-18: 24 shared, 224 web and 2 mint tests passed; typecheck and build passed.

## Criteria map

Nine criteria, no weights published.

| Judging criterion | Evidence in the project | Where stated |
| --- | --- | --- |
| Functional completeness | Onboarding to paid minute to receipt, on testnet | Sections 6, working list |
| User flow and experience | Free run first, budget cap, gear is not cut off instantly on a failed payment | Sections 1, 4, 6 |
| Relevance to Fiber Network and CKB | Node per browser, invoice per minute through Bottle, Spore gear | Section 6 |
| Technical soundness | Payment proofs, ownership checks, 250 tests, stated trust limits | Section 6 |
| User friendliness | No wallet to play, staged onboarding, plain failure messages | Section 4 |
| Market viability | Sources, hypothesis, test plan, stated gaps | Section 2 |
| Documentation quality | PRD, GDD, architecture, security, testing, deployments in `docs/` | Repo |
| Practical usefulness | "Rent instead of buy" for any on-chain game item | Sections 1, 7 |
| Potential for further development | Hosted LSP, sales, shared gear across games | Section 7 |

## Sponsor / prize requirements

| Requirement | Done | Evidence |
| --- | --- | --- |
| Project summary | Draft | Section 1 |
| Audience, market research, PMF, acquisition | Draft | Section 2 |
| Team name and members | No | Section 3 `[fill]` |
| Hosted product interface | Yes | https://locare-2mm.pages.dev |
| Video demonstration | No | Section 5 `[fill]` |
| Technical breakdown with Fiber use | Draft | Section 6 |
| Roadmap and go-to-market | Draft | Section 7 |
| AI allowance claim | No | Section 8 `[fill]` |
| Functional demo, working vs mocked stated | Draft | Working list above |

## Links

Checked by anonymous command-line request on 2026-12-17: every link in this file, the README, PITCH and DEMO answered 200, except the explorer, which answers 429 to scripts. Not yet opened in a private browser window.

| Link | Purpose | Opens logged out | Checked at |
| --- | --- | --- | --- |
| https://github.com/woydarko/locare | Source | Yes (HTTP 200). A fresh clone installed, built and passed all 249 tests | 2026-12-17 16:10 UTC |
| https://locare-2mm.pages.dev | Working app | Yes (HTTP 200; `/api/health` ok) | 2026-12-17 16:10 UTC |
| [fill: video URL] | Demo video, plays to the end | Not checked | |
| Deck | Not listed as a deliverable | n/a | |
| Explorer links (section 5) | On-chain proof | Not checked: the explorer answered 429 to the script. Transactions confirmed by RPC. Open them in a browser | 2026-12-14 15:05 UTC |

## Rules compliance

The seven rules from the official announcement.

| # | Rule | Evidence | OK |
| --- | --- | --- | --- |
| 1 | Individuals and teams may enter | Solo entry | Yes |
| 2 | Only new projects; no pre-existing or repurposed ones | Hackathon runs 4 to 18 December. First commit `4af5a57` on 2026-12-13 19:41 +07:00; history runs from there to the current HEAD. | Yes |
| 3 | Viable user-facing product, not infrastructure | A playable game at the live link | Yes |
| 4 | Code privately available to judges | Public repo | Yes |
| 5 | No plagiarism | Public SDKs used as libraries; assets CC0 or generated for Locare (`LICENSES.md`) | [fill: confirm] |
| 6 | Submit through CKBoost | Registration quest first, then the other two | [fill] |
| 7 | No deadline extensions | Submit by 2026-12-18 23:29 UTC | [fill] |

Related point: there is no shared public LSP, and teams run the Fiber service they need. Locare uses no LSP. It runs a Fiber node in every browser and routes through the public Bottle node.

## Submission log

| Event | Time | Notes |
| --- | --- | --- |
| Draft saved | | |
| Final submitted | | confirmation ID / screenshot: |
| Post-submit check (re-opened page, links, text) | | |
