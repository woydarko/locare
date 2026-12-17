# Pitch: Locare

Status: draft, 2026-12-14. Anything marked **Proposal** or **Estimate** is not a fact and not yet decided.

Live: https://locare-2mm.pages.dev · Code: https://github.com/woydarko/locare

## One-liner

For players who want to try a strong item without buying it, Locare is a pixel dungeon game where they rent another player's gear by the minute over Fiber, so they pay only for minutes played and the owner never gives up the item.

In Indonesian, for the story: "Sewa senjata per menit. Barang tetap di dompet pemiliknya."

## Problem

### Who hurts
- **Renter:** a PC or browser player who wants one run with a rare item, not a purchase.
- **Owner:** a player who holds rare items that earn nothing while idle.

### What they do today
- **Buy the item or the whole account.** In Indonesia, buyers can use "rekber", a third-party escrow that holds the money until the goods arrive. A fee is often charged ([IDN Times, May 2025](https://www.idntimes.com/tech/games/scam-penipuan-jual-beli-akun-game-online-c1c2-01-nzv4h-yj4jrz)).
- **Pay a "joki"** (a paid booster). The booster needs the customer's login, and the account can be blocked if the developer detects it ([Dunia Games, Dec 2025](https://duniagames.co.id/amp/discover/article/pro-kontra-jasa-joki-di-game-online/en)). The same article quotes Mobile Legends rates of IDR 4,000 to 20,000 per star.

### Cost of the pain
- Account trades attract fraud. West Java police arrested a suspect in a Mobile Legends account-sale fraud in Bandung in 2023 ([iNews, Aug 2023](https://www.inews.id/regional/jabar/penipu-modus-jual-beli-akun-game-mobile-legends-kuras-uang-puluhan-juta-korban-di-bandung)).
- A July 2026 article that mostly promotes one marketplace says account trading is growing and that fraud, blocking and ownership disputes are common ([JawaPos](https://jawapos.com/hobi-kesenangan/2607090276/jual-beli-akun-gim-makin-diminati-seberapa-penting-jaminan-keamanan-transaksi)). It gives no figures.
- Total money lost: [needs source].

### Why per-minute renting is hard in Web2
- A card charge has a fixed part. Stripe lists 2.9% + $0.30 per domestic card charge ([Stripe pricing](https://stripe.com/pricing)). That does not work for one minute of one item.
- The platform would also have to hold both the item and the money.

### Evidence someone wants this
None yet. No interviews, survey or outside playtest has been run. The sources above show that players pay for temporary help and trade accounts at some risk. They do not show demand for renting from another player.

The closest sign is in a big game: Counter-Strike 2 lets players rent skins from the game itself for 7 days ([ProSettings, Nov 2024](https://prosettings.net/blog/cs2-skin-renting-explained/)). There the seller is the publisher, the skin only changes looks, and the term is fixed.

## Why now

- **A Fiber node runs inside a browser tab** (`@nervosnetwork/fiber-js` 0.10.1 with `@fiber-pay/sdk` 0.3.1). A player installs nothing.
- **Bottle**, the Fiber team's public testnet node, accepts the channel and puts 250 CKB on its side. A new owner can receive about 150 CKB right away.
- **The fee scales with the amount.** We measured 0.005 CKB on a 1 CKB payment (0.5%).
- **Gear can be a real on-chain object.** A Spore DOB stays in the owner's wallet and anyone can check who holds it.

Together these allow per-minute payments between two players with no Fiber node, LSP or paid server of our own. A free Cloudflare API only keeps listings and the minute ledger.

## Solution and demo moment

### Golden path
Open the site, play free, pick a listed item in the Armory, open a channel to Bottle, set a minute budget, and play while each minute is paid to the owner's browser node.

### The 10 seconds to remember
Two windows side by side. On the left the renter chains lightning with a rented Storm Spear and a coin chime marks the paid minute. On the right the owner's stall counts the earnings up. Both windows run their own Fiber node, and the spear never leaves the owner's wallet.

### Real vs limited
- **Real on testnet:** browser Fiber nodes, channels to Bottle, one real payment per minute, Spore DOB gear, CKB and cWBTC prices, channel close.
- **Limited:** an owner earns only while the stall tab is open. Rentals are shared, not exclusive. Gear effects are enforced by the game client. Everything is testnet.

## Why this is not a thin wrapper

There is no AI in the product. The work is the integration:

- A game loop that pays per minute of **active** play. Pause and menus cost nothing.
- An invoice relay: the renter pays an invoice that the owner's own node issued, through Bottle, with a last-hop hint.
- The renter's node checks amount, asset, payee and payment hash before paying.
- Failure handling that respects the player: a failed payment does not cut the gear off instantly. It stays until the room is cleared, for at most 20 s.
- On-chain checks that the lister still holds the item.
- A game that is fully playable without paying.

## Target audience

| Segment | Who | Why they would use it | Main barrier |
| --- | --- | --- | --- |
| Renters (who pay) | Casual and mid-core PC and browser players, Indonesia first, then Southeast Asia | Try a different playstyle for one run | Needs a funded channel before the first rental |
| Owners (who earn) | Players and collectors with rare gear | Income without selling or handing over the item | Stall tab must stay open |
| Later (Proposal) | Developers of other small games | Reuse the same gear and rental flow | No integration kit yet |

## Business model canvas

| Block | Answer |
| --- | --- |
| Customer segment (who pays) | Renters. |
| Value proposition | Renter: pay per minute played, no purchase, no login sharing. Owner: earn without losing custody. |
| Channels | Free browser game link, CKB and Fiber community, Indonesian game communities (Proposal). |
| Revenue stream | **None today.** Locare takes 0; rent goes to the owner. **Proposal:** a platform fee per paid minute. It is not designed. With no Fiber node of our own, we first need a way to collect it. |
| Key cost / constraint | Hosting is on the Cloudflare free tier. The constraints are Bottle's uptime and liquidity, the 500 CKB channel per user, and the owner being online. |
| Unfair advantage / moat | None yet. **Proposal:** a shared gear catalog used by several games, with the listings that come with it. |

Money flow today: the renter pays the price per minute (0.1 to 10 CKB, set by the owner) plus about 0.5% routing fee to Bottle. The owner receives the full price.

## Market

### What sources say
- Indonesia is the largest Southeast Asian market by player count, with more than 126 million gamers, and is forecast to reach $1.5 billion in player spending by 2030 ([Niko Partners, Aug 2026](https://substack.nikopartners.com/p/7-billion-in-2030-opportunities-in)).
- The Southeast Asian games market made over $5.6 billion in 2025 (same source).
- Another publisher counts more: over 150 million Indonesian gamers ([Marketing-Interactive, Apr 2026](https://www.marketing-interactive.com/indonesia-leads-sea-s-us-14b-gaming-opportunity-as-brands-lag-in-localisation), citing Ampverse).
- Indonesia is described as mobile-only, with e-wallets such as GoPay, OVO and DANA as the most used payment methods ([Antom report, undated](https://knowledge.antom.com/indonesia-gaming-payment-trends-report-mobile-only-nation-community-driven-play-and-a-new-generation-of-paying-gamers)).

### What this means for Locare
- These are whole-market figures. **They are not Locare's addressable market.**
- The current build is for desktop browsers (keyboard, mouse, gamepad). In a mobile-first country that is a real gap. Mobile is on the roadmap.
- Paying with CKB is a second gap: the players in these reports pay with e-wallets, not CKB.

### Size estimate (TAM / SAM / SOM)
**Estimate.** Only the first row has a source. The rest are assumptions to be tested.

| Step | Players | How |
| --- | --- | --- |
| TAM: people who play on PC in Indonesia | about 50 million | 148 million active players x 34% on PC ([Xsolla, Sep 2025](https://xsolla.com/blog/indonesia-has-a-winning-video-game-market)). PC games earn about $270 million a year there (same page, from Newzoo) |
| SAM: would try a browser game with items they can rent | about 2.5 million | Assumption: 5% of the TAM |
| SOM: renters per month after one year | 1,000 | Assumption: 0.04% of the SAM |

At 60 rented minutes a month and Rp 100 a minute (both assumptions), 1,000 renters pay about Rp 6 million a month to owners. A 5% platform fee would be about Rp 300,000. One small game is not a business on fees alone. It needs more games on the same gear, which is why that is on the roadmap.

### Alternatives today

| Alternative | What it does | What it lacks |
| --- | --- | --- |
| Buying the item or an account | Permanent access | Full price up front, scam risk with accounts |
| "Joki" boosting | Someone else plays for you | Needs your login, can get the account blocked |
| Rentals run by the game (CS2 skins) | 7 days from the publisher | Players earn nothing, fixed term |
| NFT rental protocols (Double, reNFT, IQ Protocol) | Lend NFTs through contracts, for example with [ERC-4907](https://eips.ethereum.org/EIPS/eip-4907) | Built around set rental periods and on-chain transactions, not a payment per played minute |

### First 100 users (Proposal)
1. 10 invited testers who play the free run and then one rental.
2. CKB and Fiber community: the "Build on CKB" Telegram and Nervos Talk.
3. Indonesian game Discord and Facebook groups and campus gaming clubs, with the free run as the hook.
4. Owners: mint demo gear to testers who agree to keep a stall open at set hours.

## Product-market fit

### Hypothesis
Players who enjoy the free run will pay for a few minutes of rented gear to play differently, and enough owners will keep a stall open to supply them.

### How to test it
All thresholds are **Proposals**. No test has been run.

| Question | Test | Pass if |
| --- | --- | --- |
| Is the game fun for free? | 5 outside testers, 2 runs each, 3-question form | 3 or more start a second run unprompted and rate controls 4/5 or higher |
| Will they rent? | Same testers, funded testnet channel, one rentable item | 3 or more rent, and 2 of them rent again |
| Will owners stay online? | 3 owners for one week | Stalls open during agreed evening hours on most days |
| Is setup acceptable? | Time a fresh user from faucet to first paid minute | Under 5 minutes without help |
| Do payments hold up? | Count paid vs failed minutes in the ledger | 95% or more paid within 20 s |

The biggest risk to the hypothesis is setup cost. A channel takes 500 CKB to rent minutes that cost a few CKB. On testnet the faucet hides this. On mainnet it would not.

## User acquisition

All **Proposal**.

1. **Hook:** a free game with no wallet prompt. Renting is offered, never required.
2. **Conversion:** the Armory shows what rented gear does before asking for any setup.
3. **Sharing:** short clips of rented gear effects, posted by the builder and testers.
4. **Supply first:** recruit a few owners and publish their stall hours, so renters do not arrive at closed stalls.
5. **Measure:** rentals and paid minutes from the existing ledger, plus short tester interviews. There is no analytics tracking today.

## Roadmap

Order is a **Proposal**. No dates are promised.

| Item | What it fixes |
| --- | --- |
| Hosted LSP for offline owners (Fiber v0.11 release candidates) | Owners earn with the tab closed |
| Keysend with custom records, once the WASM node exposes received payments | Removes the invoice relay. Our spike sent the payment, but the browser payee could not read the record |
| Atomic gear sale with an HTLC lock | Owners can sell, not only rent, without a middleman |
| More games using the same gear DOBs | An item is useful in more than one place |
| Wallet connector (CCC / JoyID) | Keys no longer live only in browser storage |
| Mobile and touch controls | Reaches the main Indonesian platform |
| Mainnet | Real value. Only after a security review, a multisig mint key and a fix for channel setup cost |

## Go-to-market

All **Proposal**.

1. **Testnet pilot:** 10 to 20 testers, a few owners with set stall hours, the tests above.
2. **Fix what blocks them:** setup time and owner uptime first (Hosted LSP).
3. **Second game:** one other small game reads the same Spore cluster, to show that gear carries over.
4. **Mainnet decision:** only if renters come back and owners stay. Start with Indonesian communities.

## Judging criteria map

The organizers list nine criteria with no weights.

| Criterion | Where it is shown |
| --- | --- |
| Functional completeness | Golden path on testnet: onboarding, Armory, rental, per-minute payment, summary with proofs |
| User flow and experience | Free run first; 3 floors and a boss; no payment prompt during a fight |
| Relevance to Fiber Network and CKB | A Fiber node in every browser, per-minute payments through Bottle, Spore DOB gear |
| Technical soundness | Spikes before build, payment proofs, on-chain ownership checks, 250 passing tests (24 shared, 224 web, 2 mint) |
| User friendliness | No wallet to play, budget cap shown before paying, plain failure messages |
| Market viability | Problem, market and business model above, including the gaps |
| Documentation quality | PRD, GDD, architecture, security, testing and deployment evidence in `docs/` |
| Practical usefulness | "Rent instead of buy" can apply to any game whose items are on-chain |
| Potential for further development | Roadmap above |

## Ask and next steps

- **Feedback** from the Fiber team on Bottle limits and on reading received payments in the WASM node.
- **Help** testing the Hosted LSP for offline owners.
- **Testers:** players and owners for the pilot.
- **Next:** run the five tests above and decide from the results.
