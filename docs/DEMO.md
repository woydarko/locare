# Demo

Script and runbook for Locare. Rehearse at least 5 times before recording the final video (2:00-2:45) and log every run below.

## Setup before every run
- [ ] Current `HEAD` (`git rev-parse --short HEAD`) is deployed at `https://locare-2mm.pages.dev`. `GET /api/health` returns `{"api":"ok","db":"ok"}` and `window.crossOriginIsolated === true` in the console.
- [ ] Back up the `localStorage` keys `locare-spike-A`, `locare-spike-A:apiKey`, `locare-spike-B` and `locare-spike-B:apiKey` from the demo browser profile (Brave on the builder's laptop). Burner keys exist only there.
- [ ] Screen `1920x1080`, two browser windows side by side (not two tabs):
  - Left, about 55% wide, renter: `https://locare-2mm.pages.dev/?as=spike-A`
  - Right, about 45% wide, owner: `https://locare-2mm.pages.dev/?as=spike-B`
- [ ] Keep the owner window visible for the whole run. A background tab slows the 2 s inbox loop; one payment took about 15-20 s, past the 15 s invoice wait.
- [ ] Zoom 110-125% so UI text and hashes read on a phone screen. Hide bookmarks bar. Turn OS notifications off.
- [ ] Owner pre-flight (`My Stall`):
  - `Can receive` shows enough CKB (a fresh channel shows 150 CKB). For the cWBTC beat it must show cWBTC above 0.01; if it shows 0, click `Send 1 cWBTC to Bottle to receive cWBTC`.
  - `Storm Spear`: asset `CKB`, price `1`, click `Open` (or `Update`). The pill reads `(o) Open`, with `[Authentic]`.
  - Mute the owner browser tab.
- [ ] Pause the unattended demo stall (stop `tools/stall-keeper/keeper.mjs` and its Chrome). Otherwise the Armory shows two open Storm Spears, and renting the wrong one pays the demo stall, not the owner window on the right. Start it again after recording.
- [ ] Renter pre-flight: at least 10 CKB spendable on the CKB channel and more than 0.01 cWBTC on the cWBTC channel. In `Settings`: `Master volume` 100%, `Music` 60%, `Sound effects` 80%. Leave the window on the title screen.
- [ ] Evidence not visible in the hosted UI (CKBoost asks for it):
  - DevTools Network docked, filtered to `invoices` or `ticks`, to show one `fibt...` invoice, payment hash and preimage.
  - Three explorer tabs on `https://pudge.explorer.nervos.org/`:
    1. Current renter channel funding tx `0x8b7f98215c9a783039a2d211f6b4c05b045e7783bb1f9e7811fc09f1bc561f2c`
    2. Channel close refund tx `0x738fb71598d71bdb849469a64ad8b7b7bb550f01ccf1b65946cf4a08e8b09db2`
    3. Storm Spear mint tx `0xa1e907d141c8b92f62dadcec816fe93f344a991619f70ba837aff2add6594b0a`
- [ ] Backup recording file is on disk (see `Backup recording`).

## Script (target 2:25, or 2:35 with the cut-in)

| Time | Say | Do (exact clicks) | Expected on screen and caption | If it breaks |
| --- | --- | --- | --- | --- |
| Hook 0:00-0:10 | "Rent a rare weapon for one dungeon run. The owner gets paid every minute and never hands over the item." | Show both windows. Left in the village (the main menu), right on `My Stall`. | Left: title (`Play`, `Armory`, `My Stall`, `Settings`). Right: Storm Spear `(o) Open`, `[Authentic]`, `1 CKB / min`. Caption: `Locare: rent pixel-dungeon gear per minute over Fiber` | Play the backup video. |
| Problem 0:10-0:30 | "Today you buy rare gear, or you trust a middleman. In Indonesia that means account sharing or a rekber escrow, and people get scammed. Card fees make a one-minute rent pointless. Locare is free to play, and rented gear changes how you fight." | Point at `Play`, then click `Armory` on the left. | Armory lists the gear; `checking chain...` turns into `[Authentic]`. Storm Spear: `EPIC`, `1 CKB / min`, `(o) Open`. Caption: `Free to play. Rented Spore DOB gear changes combat.` | Click `Retry` once, else `Play`. |
| Optional cut-in 0:30-0:40 (shifts later times by 10 s) | "A new player funds a game wallet. The Fiber node in the browser then opens a channel to Bottle." | Record beforehand in a fresh identity (`?as=demo-new`, funded with at least 501 CKB): `Armory` -> `Rent`. Speed up the channel wait and say so in the caption. | `Join Fiber` stages: the channel line moves through `NEGOTIATING_FUNDING` ... `AWAITING_CHANNEL_READY`, then `Rent Storm Spear` opens with `Your channel: 400 CKB`. Caption: `Channel to Bottle (wait sped up)` | Leave the cut-in out. A fresh-profile onboarding has not been run yet, so record it before counting on it. |
| Rent and minute 1 0:30-0:50 | "Both windows run a Fiber node inside the browser, connected to Bottle, a public node. I pick the Storm Spear, set five minutes, and start." | Left: `Rent` on Storm Spear. In `Rent Storm Spear`, `Max minutes` is `5` (the bill reads `Max cost (1 CKB x 5 min) 5 CKB`, `Fees about 0.05 CKB`, `At most 5.05 CKB`). Pause on `Your channel: ... CKB` (the channel to Bottle is already open), then click `Start run`. On the stage map press `E`. | `Paying minute 1...`, then the stage map (the clock stands still), then Cellar room 1 with the Storm Spear icon, a 60 s ring and `1 min paid  1.005 CKB`. Right, within a few seconds: `Earned` rises by 1 CKB and a `min 1 Paid 1 CKB` line appears. Caption: `Minute 1: renter node -> Bottle -> owner node` | If it waits over 15 s, check the owner window is visible. Click `Play without gear` and cut to the backup video. |
| Combat and minute 2 0:50-1:20 | "Time only counts while you play. Pause stops the clock. Every third hit, the spear chains lightning. At sixty seconds the next minute is paid. The owner's earnings follow a few seconds later." | Left: move (`WASD`), dodge (`K`), hit three times (`J` or left click). Tap `Esc`, then `Esc` again. Fight past 60 s of play. Show `POST /api/owner/invoices` or `ticks/2/proof` in DevTools for 2 s. | `+1 min` floats up with a coin chime; label reads `2 min paid  2.01 CKB`. Right, within a few seconds: `Earned` +1 CKB, `Can receive` -1 CKB, `min 2 Paid 1 CKB`. Caption: `60 s of play, then minute 2 is paid through Bottle` | If the HUD shows `Rental ended: payment failed. No further charges.`, clear the room to show the gear fading, then cut to the backup video. |
| Summary 1:20-1:40 | "You pay only for minutes you played. Each paid minute has a preimage, and the browser checks it against the payment hash." | Left: `Esc`, then `Q`. | `Run summary`: `Rented Storm Spear`, `Minutes paid 2`, `Spent 2 CKB`, `Fees 0.01 CKB`, `Total 2.01 CKB` and two `Paid ... proof ...` rows. Caption: `sha256(preimage) == paymentHash. The item never left the owner.` | If it says `Finishing the payment for the current minute...`, wait. |
| cWBTC 1:40-1:55 | "Gear can also be priced in testnet cWBTC. The owner switches the price, and the next run pays in cWBTC." | Right: asset `cWBTC`, price `0.01`, `Update`. Left: `Armory` -> `Rent` -> `Start run`. Afterwards set the price back to `1` CKB. | Budget shows `Max cost (0.01 cWBTC x 5 min) 0.05 cWBTC` and `Your cWBTC channel: ...`. HUD: `1 min paid  0.01005 cWBTC`. Right: `Earned` includes cWBTC. Caption: `0.01 cWBTC per minute, 0.5% fee` | Live only: skip if past 1:40 or if the owner cannot receive cWBTC. In the recording, redo the take. |
| Tech 1:55-2:15 | "Each item is a Spore DOB in the Locare cluster on CKB testnet. Channels open on chain and can be closed to get the CKB back. There is no LSP. The owner keeps the tab open to earn. Gear effects are enforced in the client, and proofs show each minute was paid." | Bring up the explorer tabs: channel funding, close refund, Storm Spear mint. | Funding tx, close tx (496.985 CKB back to the renter, 253.015 CKB to Bottle), and the Spore cell under the owner's lock. Caption: `CKB testnet + Fiber testnet. 0.5% routing fee.` | If the explorer is slow, show `docs/hackathon/DEPLOYMENTS.md`. |
| Next 2:15-2:25 | "Next: a hosted LSP so owners earn while offline, wallet sign-in, atomic sales, and other games using the same gear." | Back to the two windows side by side. | Left: run or summary. Right: `My Stall` earnings. Caption: `Roadmap: hosted LSP, JoyID/CCC, HTLC sales, more games` | Hold on `My Stall`. |

The moment to remember: the left screen shows `+1 min` at the 60 second mark, and a few seconds later the owner's `Earned` goes up, while the Storm Spear stays in the owner's wallet.

## Seed data and accounts
No secrets or keys here. Burner keys live only in the demo browser profile.

| Role | Identity | Public details (from `DEPLOYMENTS.md`) | Demo values |
| --- | --- | --- | --- |
| Renter | `?as=spike-A` | Fiber pubkey `026b9b17...8a278a`; CKB channel outpoint `0x8b7f98215c9a783039a2d211f6b4c05b045e7783bb1f9e7811fc09f1bc561f2c00000000`; cWBTC channel outpoint `0x062c0615b3f00ab0a65364fb7e98685b4c39ac6f5f8a2853742ea02c0c79da8c00000000` | Budget 5 minutes |
| Owner | `?as=spike-B` | CKB address `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdkz238yqqsvxdm58sjgjkcmuq82dlg8qc42flhf`; Fiber pubkey `03456543...b2b6`; CKB channel outpoint `0xaa981dd00dc8694f2d8ae8684d515c025c3d041c5053474cb3c8249e7a258f2500000000`; cWBTC channel outpoint `0x21b6d52e2282501b7acbc333a9823231fd4d94ed8905d4db2ac2cc202db0be4e00000000` | Storm Spear: `1` CKB/min, `0.01` cWBTC/min |
| Bottle | `/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo` | Pubkey `0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71` | 0.5% fee measured |
| Cluster and gear | Cluster `0x38327c2b44839cd3620de2c37118df86ebb360d39fe541bf61f97544e247749f` | Storm Spear #1 `0xe24da81cb1f2ce00bf40a8f0b3b5b912ee1a491146f9d97b1e50e0012320d719`; Ember Keris #1 `0x3ffa09e94dd544e5da90241661696d119bafeea09b005cdc11cc736f29fcb00d`; Rattan Ward #1 `0xb4f343fbb8b5445097fd37dd65013e321feae5833a003ad54ad8ebec88e6497e`; Wind Sandals #1 `0x49d384dbbd37277433b2565b76f81b00b0bd0790aa6501454be04b2a17ab7c8b`; Lantern of Echoes #1 `0x21128050c9d22690b44e11e0f12befd0b2ef184e4c9f5722edcc3c8daaadbc4a` | Minted to the owner |

## Reference transactions
CKB testnet explorer, in click order:
1. Locare cluster cell: [0xb13e444e...](https://pudge.explorer.nervos.org/transaction/0xb13e444eac4435e799368ce2e4672c6a624b12153a7f230e846ea953685db63c)
2. Storm Spear #1 mint: [0xa1e907d1...](https://pudge.explorer.nervos.org/transaction/0xa1e907d141c8b92f62dadcec816fe93f344a991619f70ba837aff2add6594b0a)
   - Other gear: Ember Keris [0xbd866dfa...](https://pudge.explorer.nervos.org/transaction/0xbd866dfa56720339611bb5b5985291631cab4dad16681e3eaaf34d6496c8d86a), Rattan Ward [0x9ac7ac18...](https://pudge.explorer.nervos.org/transaction/0x9ac7ac1835535f9365e729460738566fdc033bbe54dca4573a48b59c227df793), Wind Sandals [0x5241df98...](https://pudge.explorer.nervos.org/transaction/0x5241df98d8e3f1d63d48753702a4c83da92433b37e3788066af34b60cfe086a0), Lantern of Echoes [0xf04df415...](https://pudge.explorer.nervos.org/transaction/0xf04df415851eaf0eb52adec8b541d4bda995831cfbcff00fd56787c9e1914eaa)
3. Owner CKB channel funding: [0xaa981dd0...](https://pudge.explorer.nervos.org/transaction/0xaa981dd00dc8694f2d8ae8684d515c025c3d041c5053474cb3c8249e7a258f25)
4. Renter first CKB channel funding (later closed): [0x2b5b20f1...](https://pudge.explorer.nervos.org/transaction/0x2b5b20f151c9cf2a1380afde4fbd3758ba103dc1f677d5579a1517c287831681)
5. Renter channel close (496.985 CKB back to the renter, 253.015 CKB to Bottle): [0x738fb715...](https://pudge.explorer.nervos.org/transaction/0x738fb71598d71bdb849469a64ad8b7b7bb550f01ccf1b65946cf4a08e8b09db2)
6. Renter current CKB channel funding: [0x8b7f9821...](https://pudge.explorer.nervos.org/transaction/0x8b7f98215c9a783039a2d211f6b4c05b045e7783bb1f9e7811fc09f1bc561f2c)
7. cWBTC channel funding: renter [0x062c0615...](https://pudge.explorer.nervos.org/transaction/0x062c0615b3f00ab0a65364fb7e98685b4c39ac6f5f8a2853742ea02c0c79da8c), owner [0x21b6d52e...](https://pudge.explorer.nervos.org/transaction/0x21b6d52e2282501b7acbc333a9823231fd4d94ed8905d4db2ac2cc202db0be4e)

## Failure plan

| If this fails | Do this | Max time lost |
| --- | --- | --- |
| Listing shows `( ) Closed` / `Unavailable` | Bring the owner window to the front, wait a few seconds (or click `Open`). The Armory refreshes every 10 s; or press `Esc` and reopen it. | 10 s |
| Stuck on `Paying minute 1...` over 15 s | Check the owner window is visible. If Bottle is stalling, click `Play without gear` and show the backup video for payments. | 10 s |
| A later minute gets no invoice | HUD: `Rental ended: payment failed. No further charges.` The gear stays until the room is cleared or 20 s of play. Summary row: `Not charged (NO_INVOICE)`. | 0 s |
| A later payment fails, or the owner is already offline | Same HUD message. Summary row: `Failed`. | 0 s |
| `Locare is open in another tab. Close it, then retry.` | Close the duplicate tab, click `Retry`. | 5 s |
| Price changed at `Start run` | Click `Back to Armory`, pick the gear again, start. | 5 s |
| Owner cannot receive CKB (`Receiving full: your channel cannot accept more payments.`) | Close the channel in `Settings` and open a new one before the run, or play the backup video. | Minutes |
| Owner cannot receive cWBTC (no error line; the cue is the `Send 1 cWBTC to Bottle to receive cWBTC` button) | Click the button. | 10 s |
| Bottle or CKB testnet RPC down | Click `Play` to show the game with the base kit, then play the backup video. | 5 s |

## Judge Q&A prep

| Likely question | Short answer |
| --- | --- |
| Why no LSP, and why must owners stay online? | There is no shared public LSP for the hackathon; teams run the Fiber service they need. Locare runs a node in every browser and routes through Bottle, so there is no paid server and no custody. The cost: owners must be online to be paid, and if Bottle is down, rentals stop. |
| What if the owner closes the tab mid-run? | After 15 s without a heartbeat the listing shows Closed. The renter's next minute is not paid: `Not charged` if no invoice arrives, `Failed` if the API already sees the owner offline. The gear stays until the room is cleared or 20 s of play. This path has not been run live. |
| Can a modified client keep gear without paying? | Yes. Gear effects are enforced in the client. Proofs show which minutes were paid. The Spore DOB cannot be taken, because it never leaves the owner's lock. |
| What are the routing fees? | Measured on testnet: 0.005 CKB on 1 CKB, and 0.00005 cWBTC on 0.01 cWBTC. Both 0.5%. The budget screen reserves 1% or a small floor, and the summary shows fees actually paid. |
| Why an invoice relay and not keysend? | We spiked keysend with `custom_records`. The browser node has no `list_payments`, so the payee cannot read the record, and a payer-chosen preimage cannot prove payment of a hash the owner issued. |
| Mainnet or testnet? Where are keys? | CKB and Fiber testnet only. Each identity has burner keys in `localStorage`, no extension needed. Losing the browser profile loses those testnet funds. |
| Can two players rent the same item? | Yes, rentals are shared. Several renters can pay for the same Storm Spear at once, limited by the owner's inbound capacity (about 150 CKB on a fresh channel). |
| Who is it for? | PC and browser players, starting in Indonesia and Southeast Asia, who want to try a build for one run, and owners who want income without handing over the item. |
| How do you stop fake gear? | The Armory reads each Spore on CKB and marks it `[Authentic]` only if it is in the Locare cluster. The API checks the owner's signature when a stall is set, and checks cluster and owner again when a rental starts. |
| What was built, and what is next? | A Phaser dungeon (3 floors, 15 room templates, 5 enemy types, a boss, 5 gear effects), a browser Fiber client, a Cloudflare API with D1, and a Spore mint CLI. Next: hosted LSP, wallet sign-in, HTLC sales, more games on the same gear. |

## Rehearsal log (at least 5 runs)

| Date | Run # | Duration | What broke | Fix |
| --- | --- | --- | --- | --- |
| | 1 | | | |
| | 2 | | | |
| | 3 | | | |
| | 4 | | | |
| | 5 | | | |

## Backup recording
- File / URL: [fill: local MP4 path and public video URL]. CKBoost `Project submission` takes links only, so upload the video elsewhere.
- Spec: 1920x1080, 60 fps, renter and owner windows side by side, DevTools and explorer evidence, system and mic audio.
- Recorded at: [fill: time and commit]
- Re-record after any change to the UI, rental flow or assets.
