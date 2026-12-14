# Product Requirements Document

## Project context
- Product: **Locare** (Latin: "to rent"). A 2D pixel-art action dungeon game where players rent powerful gear by the minute from other players, paid with Fiber Network streaming micropayments.
- Owner: user (solo builder, with AI coding agent)
- Status: Approved (2026-12-13)
- Problem:
  - Players who want to try a strong item in an online game today must buy it outright, or go through risky middlemen (in Indonesia: "rekber" escrow accounts, account-sharing, "joki") where scams and chargebacks are common.
  - Players who own rare items get nothing from them while they are idle. Renting items in Web2 games is rare because tiny per-minute payments cost more in card fees than they are worth, and because the platform would have to custody both the item and the money.
- Target users:
  - **Renters**: casual and mid-core PC/browser players (Indonesia first, Southeast Asia next) who want to try a playstyle for one run without committing to a purchase.
  - **Owners**: players and collectors who hold rare gear and want passive income from it without selling it or handing it to a middleman.
- Desired outcome: a renter can rent a rare item for one 3-5 minute run and pay only for the minutes played; the owner earns those payments live while their stall is open, and never loses custody of the item.

### One-line pitch
Rent legendary gear by the minute: owners keep their items, renters pay only for the minutes they play, and Fiber streams the money between them with no middleman.

### Demo moment (the 10 seconds judges remember)
Split screen: on the left a renter chains lightning through a room with the rented Storm Spear; every minute a soft coin chime plays. On the right, the owner's stall ("Lapak") drops a coin into the earnings counter at the same moment, renter browser -> Bottle -> owner browser, both running Fiber nodes inside the browser. The Storm Spear never leaves the owner's wallet, and the run summary shows each minute's payment proof.

## MVP scope
- Must ship (core):
  - A genuinely fun, comfortable, short-session pixel dungeon run that is playable **without any wallet or rental** (F-01, F-02, F-03, F-12).
  - Guest onboarding into Fiber with a node running inside the browser: burner identity, faucet funding, channel to the public Bottle node (F-04).
  - Armory: browse rentable gear verified on-chain (Spore DOB in the Locare cluster) with owner status and price (F-05).
  - Rent gear for a run with prepaid per-minute payments; gear works in-game only while paid (F-06, F-07).
  - Rentals are shared, not exclusive: one listing can be rented by several players at once, and each pays the owner per minute (decided 2026-12-13). Exclusive rental would need rental expiry and a "Rented" status; post-hackathon.
  - Owner stall: list owned gear, set price, open/close the stall, watch earnings (F-08).
  - Stall presence: a listing is rentable only while the owner's stall is open and online; it closes automatically when the owner leaves, and running rentals end gracefully (F-09).
  - Run summary with an honest payment receipt (F-10).
  - Admin tooling to mint the launch gear set into the Locare cluster (F-11).
- Explicitly excluded (protects the deadline):
  - Buying/selling gear (atomic L1/L2 swap with HTLC lock). Post-hackathon.
  - PvP, multiplayer, co-op, chat, leaderboards with prizes, any wagering.
  - Gacha, loot boxes, paid random rewards of any kind.
  - On-chain minting of loot from gameplay (gear drops). Gear supply is admin-minted for the hackathon.
  - Mainnet, real funds, fiat on/off-ramp.
  - Mobile touch controls (desktop browser only; layout must not break on small screens but gameplay targets keyboard).
  - Account system with email/password; social login.
  - Lightning (CCH) cross-network payments.
  - Earning while the owner is offline (needs a Hosted LSP and a paid server). Roadmap.
- Constraints:
  - Deadline 2026-12-18 23:59 UTC (2026-12-19 06:59 +0700); solo builder.
  - CKB Testnet and Fiber testnet only. Browser Fiber node stack from the official tutorials (`@fiber-pay/sdk@0.3.1`, `@nervosnetwork/fiber-js@0.10.1`).
  - No Fiber node or LSP of our own and no paid server: payments route through the public Bottle node; the small API runs on a free tier.
  - Must be a new, user-facing product with a publicly hosted interface and a demo video.

## User journeys

1. **Renter, first visit (no wallet)**
   - Trigger: opens the Locare URL.
   - Steps: title screen, "Play", run starts in under 60 s with the base kit, plays 3 floors and the boss.
   - Result: has fun without touching crypto; sees locked gear in the Armory teaser ("Rent to try").
   - Failure/recovery: if the browser lacks WebGL, show a clear message; the game must not depend on network after load.

2. **Renter, rents gear for a run**
   - Trigger: from the Armory, picks the Storm Spear (owner stall "Open", 1 CKB/min).
   - Steps: if no Fiber account yet, guided onboarding (F-04): create burner, copy address to faucet, wait for funds, open a channel to Bottle (progress shown). Then set a budget (max minutes), confirm, start run. Each minute is prepaid; HUD shows minutes paid and CKB spent.
   - Result: the gear is equipped and its effect is active; on run end the summary lists each paid minute with payment hash and status.
   - Failure/recovery: payment for a minute fails or times out: the gear finishes the current room (or 20 s, whichever comes first), then fades; the run continues with the base kit; no further charges. Insufficient channel balance: budget capped and explained before start.

3. **Owner, opens a stall**
   - Trigger: owner's burner address holds Locare gear (minted to them in the demo).
   - Steps: "My Stall": same onboarding (channel to Bottle), sees owned gear read from chain, sets price per minute, toggles stall "Open" and keeps the tab open.
   - Result: gear appears in the Armory as rentable; each paid minute drops a coin into the earnings counter live.
   - Failure/recovery: receiving capacity used up (a fresh channel can receive about 150 CKB): stall shows "Receiving full" with the fix (move funds or reopen the channel).

4. **Owner closes the stall (or leaves)**
   - Trigger: owner toggles Closed or closes the tab.
   - Steps: the API stops seeing the owner's heartbeat; after 15 s the listing shows Closed; a renter currently using the gear gets no invoice for the next minute.
   - Result: the renter's gear stays until the current room is cleared (or 20 s pass), then fades; the renter is never charged for a minute that was not invoiced.
   - Failure/recovery: owner returns and reopens: listing is rentable again; nothing to settle because every paid minute was already final.

5. **Admin, seeds gear**
   - Trigger: before the demo.
   - Steps: CLI mints the launch gear set as Spore DOB into the Locare cluster, to the demo owner addresses.
   - Result: gear visible on CKB testnet explorer and in the Armory with the "Authentic" badge.

## Feature specifications
| ID | User need | Behavior | Acceptance criteria | Priority |
| --- | --- | --- | --- | --- |
| F-01 | As a player, I want to play a full run without any wallet | Title -> run with base kit: 3 floors of 4-6 rooms each, then a boss; run ends on death or boss kill; no network needed after page load | Given a fresh browser with no storage, when I click Play, then a run starts in under 60 s and can be finished with the base kit without any payment prompt | Must |
| F-02 | As a player, I want combat that feels responsive and fair | Movement, attack, dodge-roll with invulnerability frames, hit-stop, knockback, screen shake, SFX, readable enemy telegraphs; tuning numbers in GDD | Given I press dodge, when an enemy attack overlaps me during i-frames, then I take no damage; given I hit an enemy, then hit-stop, flash and sound play on the frame of contact; given the demo laptop, then frame time stays under 16.7 ms in the busiest room (measured) | Must |
| F-03 | As a player, I want to understand what to do without a tutorial wall | First room teaches move/attack/dodge with in-world prompts; pause menu with controls; settings for volume, screen shake and flashes | Given a first-time player, when they enter room 1, then key prompts appear and disappear after use; given screen shake set to Off, then no camera shake occurs | Must |
| F-04 | As a renter or owner, I want to join Fiber without installing anything | Create a local burner identity (Fiber key + CKB key) in the browser; start the browser Fiber node; show funding address and faucet link; poll balance; connect to Bottle and open (or reuse) a 500 CKB channel; show the six channel stages; register the device with our API | Given a new user with a funded address, when they complete onboarding, then the channel reaches CHANNEL_READY and the UI shows spendable balance; given faucet funds have not arrived, then "Waiting for funds" shows with a retry and no channel is opened | Must |
| F-05 | As a renter, I want to see which gear I can rent and trust it is real | Armory lists gear read from CKB (Spore DOB in the Locare cluster) joined with stall data from the API: name, sprite, effect, rarity, price/min, owner status (Open / Closed) | Given a DOB in the Locare cluster held by an owner with an open stall, when I open the Armory, then it shows with an "Authentic" badge; given a Spore outside the cluster, then it is never listed; given the owner moved the item away, then the listing disappears on next refresh | Must |
| F-06 | As a renter, I want to pay only for the minutes I play | Before the run: choose max minutes (budget) and see max cost plus fee estimate. At run start and every 60 s of active play: get the next minute's invoice and pay it from the renter's channel. Menus/pause do not count | Given budget 3 minutes at 1 CKB/min, when I play 2.5 minutes and finish, then at most 3 minute-payments were attempted and never more than the budget; given I pause for 2 minutes, then no payment is made during pause | Must |
| F-07 | As a renter, I want the rented gear to work only while it is paid, without being punished mid-fight | Gear effect is enabled when the minute's payment succeeds (renter holds the preimage = proof of payment); if the next minute is not paid within 20 s, the gear stays until the current room is cleared, then fades with a message | Given an accepted tick, when I attack with the Storm Spear, then chain lightning triggers; given the next tick fails, when I clear the current room, then the gear is unequipped, the base weapon returns, and no further payment is attempted | Must |
| F-08 | As an owner, I want to list my gear and see earnings | "My Stall": gear owned by my address in the Locare cluster; set price per minute (0.1-10 CKB, step 0.1); toggle Open/Closed; while Open the tab creates invoices on request; live list of incoming minute payments and receiving capacity | Given I own the Ember Keris, when I set 2 CKB/min and Open, then it appears in the Armory at 2 CKB/min within 5 s; given a renter pays a minute, then my earnings increase by that amount within 5 s | Must |
| F-09 | As an owner, I want my stall to close safely when I leave, and as a renter I want a fair end | Owner client sends a heartbeat every 2 s while Open; listing becomes Closed after 15 s without heartbeat; for an active rental, a tick with no invoice within 15 s fails without any charge and the gear fades after the room | Given an active rental, when the owner closes the tab, then within 15 s the listing shows Closed, no further minute is charged, and the renter's gear fades after the current room; given the owner reopens, then the gear is rentable again | Must |
| F-10 | As a renter, I want an honest receipt | Run summary: time played, minutes paid, CKB spent, fees, each payment hash with status (Paid / Failed / Not charged) and its proof (preimage), plus a note on what is real vs simulated | Given a finished run with 3 paid minutes, then the summary lists 3 payment hashes whose statuses match the node records and whose preimages hash to the payment hashes | Must |
| F-11 | As the operator, I need to seed authentic gear | CLI: create the Locare cluster once, mint gear DOB (gear id, rarity, stats, effect id, sprite id) to given addresses; print tx hashes | Given the cluster exists, when I mint "storm-spear" to address A, then the Spore appears in A's cells with cluster_id = Locare cluster and the Armory shows it | Must |
| F-12 | As a player, I want sound and music that make the run feel alive | SFX for hit, hurt, dodge, pickup, payment tick (soft coin), boss; one dungeon loop and one boss loop; volume sliders | Given volume > 0, when a minute payment is accepted, then a soft coin sound plays once; given volume 0, then nothing plays | Must |
| F-13 | As a renter, I want more gear variety | Two extra gear pieces (trinkets) beyond the three launch weapons | Given a trinket is rented, then its effect is visible in the run | Should |
| F-14 | As a user, I want to close my channel and get CKB back | Cooperative close from settings; shows refund on chain | Given no pending payments, when I close, then the channel reaches Closed and the refund tx is linked | Should |
| F-15 | As a player with a controller | Gamepad support (move, attack, dodge, pause) | Given a standard gamepad, then all core actions work | Could |
| F-16 | As a renter, pay in a test token | Price gear in cWBTC via a UDT channel | Given a cWBTC channel, then a minute can be paid in cWBTC | Could |

## Judging criteria -> feature mapping
| Criterion | Covered by |
| --- | --- |
| Functional completeness | Golden path F-04 -> F-05 -> F-06/F-07 -> F-09 -> F-10, all on testnet, plus demo video |
| User flow and experience | F-01, F-02, F-03, F-12 (fun first), F-07 (no mid-fight punishment), onboarding progress in F-04 |
| Relevance to Fiber Network and CKB | Fiber nodes running in every player's browser, multi-hop invoices through Bottle, per-minute micropayments (F-06), preimage as payment proof (F-10), Spore DOB gear with cluster authenticity (F-05, F-11) |
| Technical soundness | Spikes S-1..S-5 before build, on-chain ownership re-checks, cryptographic payment proofs (F-10), TESTING.md matrix |
| User friendliness | Play without wallet (F-01), budget cap before paying (F-06), clear failure states |
| Market viability | PITCH: rental economy for game items, Indonesian middleman pain, owner passive income |
| Documentation quality | 8-doc bundle + GDD + README + DEMO |
| Practical usefulness | Pattern reusable by any game with on-chain items: "rent instead of buy" |
| Potential for further development | Roadmap: Hosted LSP so owners earn while offline, atomic buy/sell (HTLC lock), more games sharing the gear, mainnet, mobile |

## Success measures
- Fun: at least 3 playtesters each finish 2 runs voluntarily and rate controls >= 4/5 in a 3-question form, during the Verify phase. Target is an estimate.
- Time to first play: under 60 s from opening the URL to controlling the character on a 20 Mbps connection.
- Rental reliability: in 5 demo rehearsals, at least 95% of minute payments succeed within 20 s of the minute starting (estimate; actual numbers go to TESTING.md).
- Stall close: in rehearsals, a closed stall stops charging within one tick and the renter's gear fades after the room every time.
- Performance: 60 fps target in the busiest room on the demo laptop; no frame over 33 ms for more than 1 s.
- Accessibility: all menus keyboard-navigable; UI text contrast >= 4.5:1; screen-shake and flash toggles; rarity shown by label, not color alone.

## Open decisions
- S-1: Renter browser node pays an owner browser node through Bottle (invoice + last-hop hint) from our app. Owner: builder, needed before: end of Plan phase (2026-12-14 14:49 +0700).
- S-2: Two identities running at once (two browser profiles or machines) for the demo. Owner: builder, before: Plan end.
- S-3: Bottle numbers: auto-accept, 250 CKB contribution, routing fee per 1-minute payment. Owner: builder, before: Plan end.
- S-4: Cloudflare Pages with COOP/COEP headers, Functions and D1 runs the browser node from the hosted URL. Owner: builder, before: Plan end.
- S-5 (optional): keysend with custom_records through Bottle (could remove the invoice relay). Owner: builder.
- Hosting: Cloudflare Pages + Functions + D1 free tier. Proposal - needs approval (needs a free Cloudflare account). Owner: user, before: Plan end.
- Art sources: decided 2026-12-13 - Pixel Art Atlas 1.4M (CC0-1.0) first, matching agy-generated sprites for gaps. Audio sources still open (CC0 SFX/music). Owner: user.
- Full rules on the CKBoost campaign page (templates/starter code allowed?). Owner: user, before: Build start.

## Definition of ready
Scope, journeys, and acceptance criteria are approved. Unresolved blocking questions are identified (above) and scheduled as Phase 3 spikes.
