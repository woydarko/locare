# Testing

## Goals and scope
Before the demo: the golden path (PRD F-04 -> F-05 -> F-06/F-07 -> F-09 -> F-10) works end to end on testnet from a clean browser profile; the game (F-01, F-02, F-03, F-12) is fun and stable without any network; security rules in SECURITY.md hold (permissions, signatures, receipts, secrets).

## Test layers
- Unit (Vitest, proposal): rental budget math, tick scheduling (active-play timer, pause), receipt signing/verification, price and hash validation, DOB content parsing, gear effect rules, `tuning.ts` invariants.
- Integration (Vitest + `wrangler` `getPlatformProxy` local D1 with `schema.sql` loaded; handlers called directly, Pages routing not exercised): API routes (permission checks, rate limits, tick state machine, heartbeat expiry, proof verification).
- Spikes (manual, scripted where possible): S-1..S-5 against testnet + Bottle, results recorded below.
- End-to-end (Playwright, proposal): title -> run starts without wallet; Armory renders listings from a mocked API; full rental flow on testnet run manually in rehearsals (real payments cannot be fully automated reliably).
- Manual: playtests (fun, controls, readability), accessibility (keyboard, contrast, reduced motion), demo rehearsals x5.

## Acceptance test matrix
| Feature/risk | Scenario | Expected result | Layer | Status |
| --- | --- | --- | --- | --- |
| F-01 | Fresh profile, click Play | Run starts < 60 s, no wallet prompt | E2E | Not run |
| F-01 | Network disconnected after load | Run playable to the end | Manual | Not run |
| F-02 | Dodge through an enemy attack during i-frames | No damage taken | Unit (combat rules) + Manual | Not run |
| F-02 | Busiest room frame time | < 16.7 ms average on demo laptop | Manual (profiler) | Not run |
| F-03 | Screen shake Off | No camera shake | Manual | Not run |
| F-04 | Funded burner completes onboarding | Channel to Bottle reaches CHANNEL_READY, spendable balance shown | Manual (testnet) | Not run |
| F-04 | Faucet not yet arrived | "Waiting for funds", no channel opened | Unit (state machine) | Not run |
| F-05 | Spore outside Locare cluster | Never listed | Unit + Integration | Not run |
| F-05 | Owner moved the item | Listing removed on refresh; rental blocked | Integration | Not run |
| F-06 | Budget 3 min, play 2.5 min | At most 3 ticks, never more than budget | Unit | Not run |
| F-06 | Pause 2 min | No tick during pause | Unit | Not run |
| F-07 | Tick not accepted in 20 s | Gear stays until room cleared, then fades; no more ticks | Unit + Manual | Not run |
| F-07 | Tampered receipt | Rejected by client; gear not enabled | Unit | Not run |
| F-08 | Owner sets price and Open | Listing visible within 5 s | Integration | Not run |
| F-08 | Non-owner tries to list | `NOT_OWNER`, nothing stored | Integration | Not run |
| F-08 | Price outside 0.1-10 CKB | `INVALID_PRICE` | Integration | Not run |
| F-09 | Owner closes tab during an active rental | Listing Closed within 15 s; next minute not charged; gear fades after room | Integration + Manual | Not run |
| F-06 | Renter pays owner invoice through Bottle with last-hop hint | Payment Success; owner balance +amount (spike S-1) | Spike (testnet) | Not run |
| F-10 | Run with 3 paid minutes | Summary lists 3 hashes with statuses matching SDK records | Manual + Unit (formatting) | Not run |
| F-11 | Mint storm-spear to address A | Spore in A's cells with Locare cluster ID | Manual (testnet) | Not run |
| F-12 | Volume 0 | No sound on tick | Manual | Not run |
| Permissions | Renter reads another device's rental | 404, no data leaked | Integration | Not run |
| Permissions | Missing/invalid API key | 401 | Integration | Not run |
| Isolation | Owner reads earnings of another owner | Empty/denied | Integration | Not run |
| Invoice integrity | Owner client returns invoice with wrong amount/hash | Rejected, tick fails safely | Integration | Not run |
| Abuse | 6 registrations from one IP in an hour | 6th gets 429 | Integration | Not run |
| Secrets | Built web bundle | No admin key or API pepper; only the user's locally generated keys at runtime | Script (grep) | Not run |
| Proof | Renter posts preimage that does not hash to the payment hash | `BAD_PROOF`, tick not paid | Integration | Not run |
| Spike S-2 | Two identities (profiles/machines) online at once | Both nodes run; payments both ways | Spike | Not run |
| Spike S-3 | Bottle auto-accept, contribution, fee per minute | Numbers recorded in DEPLOYMENTS.md | Spike | Not run |
| Spike S-4 | Hosted URL on Cloudflare Pages with COOP/COEP | Browser node connects to Bottle from the hosted site | Spike | Not run |

## Fixtures and environments
- Synthetic users: burner identities "renter-1", "owner-1", "owner-2" created per environment; never reused on mainnet.
- External services: unit/integration tests mock the browser node behind the `fiber/` module interface and run the API on local D1; spikes and rehearsals use real browser nodes, Bottle and CKB testnet.
- Reset/isolation: in-memory SQLite per test; demo DB reset with `rm locare.db` before rehearsal 1; browser profiles cleared for "fresh user" checks.

## Verified commands
- Install: `pnpm install --frozen-lockfile` (clean clone, exit 0; verified 2026-12-14)
- Unit/integration: `pnpm -r test` (Vitest in each workspace package; verified 2026-12-13)
- End-to-end: Not configured
- Build/type check: `pnpm -F web build`, `pnpm -F web typecheck` (verified 2026-12-14)
- Deploy (testnet, pre-approved): `npx wrangler pages deploy dist --project-name locare --branch main` from `apps/web` (verified 2026-12-14)

## Release criteria
- All Must features' happy-path scenarios Passed on the demo environment; permission and secret-scan rows Passed.
- Any failing Must scenario has either a fix or a documented fallback in STATE.md and is disclosed in the README "real vs mocked" section.
- 5 demo rehearsals logged in `docs/DEMO.md`.
- Owner: builder.

## Results
- 2026-12-13 19:42 +0700 `pnpm -r test`: Passed (packages/shared 4/4). `pnpm -F web build`: Passed.

- 2026-12-13 19:51 +0700 Task 1 hosted check: `curl` shows COOP `same-origin`, COEP `require-corp`, CSP on https://locare-2mm.pages.dev; `/api/health` -> `{"api":"ok","db":"ok"}`; Chrome: `crossOriginIsolated === true`, `SharedArrayBuffer` available. Spike S-4 header part: Passed (WASM worker + Bottle WSS still to prove in Task 2).
- 2026-12-13 19:51 +0700 `pnpm -F web test`: Passed (health 2/2).

- 2026-12-13 19:56 +0700 Task 2 partial: `pnpm -F web test` Passed (7/7: health 2, channel 2, invoice 3); typecheck Passed. Hosted https://locare-2mm.pages.dev/?spike in Chrome: two FiberBrowserNode instances (A renter, B owner) started in about 4.3 s each (WASM worker + CSP OK). Note: SDK default fiber-js loader uses a @vite-ignore bare import and fails in browsers; we pass `wasmFactory: () => new Fiber()`. Spike chunk 16.7 MB (7.5 MB gzip), lazy-loaded only. S-1/S-2/S-3 payments: Not run (waiting for faucet funds).

- 2026-12-13 20:12 +0700 Spikes S-1 and S-3: Passed on the hosted site; S-2: **Partial** (both nodes ran in one tab of one Chrome profile and only A->B was paid; two profiles/machines and B->A still to test before the demo) (see DEPLOYMENTS.md measurements). Found and fixed: (1) `openChannel` right after `connectPeer` fails with "waiting for peer to send Init message" -> `retryWhilePeerInitPending` (tests added); (2) node pubkeys and invoice `payee_public_key` come without `0x` -> validator compares bare hex (test added). `pnpm -F web test`: Passed 11/11.

- 2026-12-13 23:08 +0700 Task 7 on testnet: cluster + 3 gear minted (DEPLOYMENTS.md). `pnpm -F mint run list --owner <B>` lists 3 Locare gear via indexer; server `fetchSpore` reads cluster id and owner lock correctly (live check). `pnpm -r test`: shared 14/14, web 49/49; typecheck Passed.

- 2026-12-13 23:31 +0700 Tasks 9-12: `pnpm -r test` shared 16/16, web 80/80; typecheck Passed. Live (Chrome, https://locare-2mm.pages.dev/?as=spike-B): onboarding restored the spike-B channel and registered the device; My Stall listed the 3 minted gear from CKB (can receive 149 CKB); Open on Storm Spear produced a browser CKB signature (noble, byte-identical to CCC) that the API verified against the on-chain Spore lock; `/api/gear` showed storm-spear open at 1 CKB/min. Found and fixed: Fiber WASM leaked into the main bundle via a value import (main chunk 18.5 MB -> 1.85 MB); `?as=` lowercased identity names.

- 2026-12-13 23:45 +0700 Tasks 13-16: `pnpm -r test` web 100/100 (shared 16/16); typecheck Passed; build main chunk 1.86 MB (Fiber WASM lazy). Golden path LIVE on https://locare-2mm.pages.dev (Chrome, two tabs): owner `?as=spike-B` opened Storm Spear at 1 CKB/min; renter `?as=spike-A` rented it (max 5 min), minute 1 paid at run start (HUD 1 min / 1.005 CKB), minute 2 paid automatically after 60 s active play (2.01 CKB), quit -> summary showed 2 paid minutes, fees 0.01 CKB, both proofs verified in browser; owner stall showed Earned 2 CKB (2 min), receive capacity 149 -> 147 CKB. Not run live: chain lightning visual (unit tested only), payment-failure fade path (unit tested only), 0.1 CKB fee measurement.

- 2026-12-14 12:02 +0700 Phase C (Tasks 17-21): `pnpm -F web test` 137/137; typecheck Passed; build main chunk 1.89 MB (Fiber WASM still lazy). Local scripted play (dev hook `window.__game`, manual `game.step`): enemies chase/telegraph/attack and hurt the player, room clear opens the east door, restart after a run works, boss hall runs sweep/charge/summon-once/ring-after-charge and ends in victory, room-1 prompts fade after use, music + SFX play. Live https://locare-2mm.pages.dev: Play starts a run with no console errors, Pixelify Sans loads under the CSP. Not run: a full human playthrough (difficulty/feel), Ember Keris trail and Rattan Ward reflect in a live rental, Safari audio.

- 2026-12-14 12:30 +0700 Stretch S1/S2/S3/S5: web 151/151, typecheck Passed, build OK. Live F-14 on testnet: spike-A cooperative close from Settings; refund tx 0x738fb71598d71bdb849469a64ad8b7b7bb550f01ccf1b65946cf4a08e8b09db2 committed (1 funding input -> 496.985 CKB back to A, 253.015 CKB to Bottle); on-chain balance 99,996.98 CKB. The UI first timed out (node never reported CLOSED with a hash) - fixed to accept CLOSED without hash / dropped channel and to resume after reload; the fix itself not yet re-run live. spike-A reopened a new channel (local 400 / remote 150). Not run live: gamepad hardware, Wind Sandals/Lantern rentals (minted, icons pending), Ember Bat feel.

- 2026-12-14 18:21 +0700 Stretch S4 cWBTC LIVE + review fixes: `pnpm -F web test` 161/161, `pnpm -F web typecheck` Passed, build OK, deployed. On https://locare-2mm.pages.dev: spike-A and spike-B each held 100 faucet cWBTC (read by `CWBTC_TYPE_SCRIPT`, so the type script matches the faucet cells). Both opened a 10 cWBTC channel to Bottle in about 67 s; Bottle put 0 cWBTC on its side, so A's first 0.01 cWBTC payment to B failed with `TemporaryNodeFailure`. After B keysent 1 cWBTC to Bottle (Success, fee 0), A paid B's 0.01 cWBTC invoice in 1.2 s, fee 0.00005 cWBTC (0.5%), preimage proof verified. Full flow: owner `?as=spike-B` listed Storm Spear at 0.01 cWBTC/min, renter `?as=spike-A` saw it in cWBTC in Budget (channel 9.98995 cWBTC), minute 1 paid (HUD "1 min paid 0.01005 cWBTC"), owner showed "Earned 2 CKB + 0.01 cWBTC". Found and fixed: the run summary dropped the asset and printed CKB. CKB golden path re-run after the udtWhitelist node config change: Ember Keris 1 CKB/min, minute 1 paid (1.005 CKB), payment took about 15-20 s with the owner tab in the background. Not run live: the "Send 1 cWBTC to Bottle to receive cWBTC" button in My Stall (same keysend as the spike, unit tested), PRICE_CHANGED from a real re-list (API tested), the gamepad pause fixes (no gamepad), cWBTC at the 0.001 minimum price.

- 2026-12-14 20:45 +0700 Phase 5 verify: clean `git clone` of HEAD in a scratch folder: `pnpm install --frozen-lockfile` exit 0 (after moving `pnpm.overrides` to `pnpm-workspace.yaml` and allowing the esbuild/workerd builds; before that pnpm 12 ignored the overrides and stopped with `ERR_PNPM_IGNORED_BUILDS`), `pnpm -r test` shared 24/24 and web 161/161, `pnpm -F web typecheck` exit 0, `pnpm -F web build` exit 0. Secret scan: no `.env` or `.dev.vars` tracked now or in git history, `tools/mint/.env.example` has empty values, no key names or private keys in `dist`. The spike page is now dev-server only: no spike chunk in `dist`, and live `?spike` shows the normal title screen. Live smoke with a fresh profile (`?as=judge-test`): Play starts a free run with no console errors; Armory lists gear without starting a node; Storm Spear shows Closed while the owner tab is shut (expected with Buka Lapak). Not run: fresh-profile onboarding with a new faucet grant (needs the user to submit the faucet form), the 5 demo rehearsals (Phase 6, user-run).

- 2026-12-14 local run check and test rerun (README "Run locally"), from `apps/web` with the existing `dist` (install and build not re-run): `wrangler d1 execute locare --local --file schema.sql` succeeded; `wrangler pages dev dist --binding API_KEY_PEPPER=<local dummy value>` started (both with `--persist-to` a scratch folder, dev server on `--port 8799`); `GET /api/health` -> 200 `{"api":"ok","db":"ok"}`; `POST /api/devices` -> 200 with an `apiKey`. A browser session against the local server was not run. `pnpm -r test`: shared 24/24, web 161/161, tools/mint 2/2.

- 2026-12-15 17:55 +0700 Always-on stall test (`node tools/stall-keeper/keeper.mjs`, headless Chrome on Windows, live site, fresh `?as=demo-stall` profile, 501+ CKB from the faucet): Passed. The script opened My Stall, the channel to Bottle became ready, it pressed Open by itself after Storm Spear #2 was minted to it. spike-A rented it: 2 minutes paid, then 1 more after the owner's Chrome was force-killed and restarted (listing open again in about 40 s, channel balance kept: Can receive 150 -> 148 -> 147 CKB, Earned 3 CKB). Minute 1 took 5.8 s and 2.7 s. Memory 1 to 1.5 GB, about 0.6 core. The same run showed an open bug: after Play again or a second rental, the `RUN OVER` text of the old summary scene stays on top of the game. Not run: Linux/VPS, overnight, a crash in the middle of a payment.

- 2026-12-15 18:30 +0700 RUN OVER and text fixes, deployed (`5b2e9531`): `pnpm -F web test` 168/168, typecheck and build Passed. Scripted Chrome at 125%, 100% and 390 px: every screen sharp, menu text is two flat colours, Enter during loading and Enter mid-run are harmless, Space works on Play again. Live with the headless stall: two paid rentals in a row, minute 1 paid in 4.6 s and 2.8 s, no `RUN OVER` over the second run, Escape ignored on `Paying minute 1...`. Not run: Firefox and Safari, moving the window between monitors, the Forge, Reliquary and boss screens with the new font.

- 2026-12-17 01:00 +0700 Experience upgrade live (village menu, lighting, redrawn art, HUD outside the arena, ElevenLabs sound): web 206/206, shared 24/24, mint 2/2, typecheck and build Passed, also from a clean clone without the sound files. T3 review of the visual part: APPROVE, its minors fixed; the last decals, the village round 2 and the sound were not reviewed. Live: 54 sound files load, one paid minute in 3.8 s, demo stall open. Not run: listening test by a person, Firefox and Safari, a real gamepad, a full human run to victory.

- 2026-12-17 01:40 +0700 Pixel panels and village talk order live (`ac953803`): web 207/207, typecheck and build Passed; T3 review APPROVE, both minors fixed. Live: Armory to receipt with the new panels, minute 1 paid in 6.0 s, two clicks on Start run in the same tick made TWO rentals and two payments (found in D1). Fixed in the shared Button (`run-once.ts`): replayed locally, 3 clicks made 3 rentals before and 1 after. A deploy broke the open demo stall page (old page asked for a removed chunk); pages now reload themselves once, replayed locally. Not run: cWBTC in the new panels, Firefox and Safari, a real gamepad, a full human run to victory.

- 2026-12-17 05:55 +0700 Village music (`music-village`, ElevenLabs, gitignored like the sound effects): web 214/214, typecheck and build Passed. Traced in headless Chrome: plays with the night ambience at 0.30, drops to 0.19 while a panel is open and goes on from the same place, fades to the dungeon track, returns after the run summary. Not run: listening test by a person; the wait for the first click has only a unit test.

- 2026-12-17 19:05 +0700 Stage map and lights with a visible source only, live (`beed41a5`): web 218/218, shared 24/24, typecheck and build Passed. Headless Chrome: Play -> map -> Cellar by key and by mouse; walking through the last door of a floor with D held opens the map and leaves it open; Forge, Reliquary and the Vault Warden follow; play time does not grow while the map is open; Esc and a hidden tab on the map do not pause; a second run shows the stages reached before. Live: village, map and Cellar load without errors; the demo stall is open again. Not run: a paid rental through the map (Claude in Chrome was not connected), gamepad on the map, a full human run, an independent review.

- 2026-12-17 20:42 +0700 Paid rental through the stage map, live (Brave on Windows, renter `?as=spike-A`, owner the headless demo stall): Passed. Minute 1 paid in 4.4 s, then the map opened. The map stayed open for about 88 s with no second charge. After 60 s of play in the Cellar minute 2 was paid in 3.8 s. Summary: 2 minutes, 2 CKB + 0.01 CKB fees, both proofs verified (payment hashes `0x679fd1...99f3`, `0xef631c...39a1`). Owner: Earned 11 -> 13 CKB, Can receive 139 -> 137 CKB. No page errors. The run was played by scripted key presses. Not run: a map between floors during a paid rental (tested only without payment), gamepad on the map, a full human run.

- 2026-12-17 22:30 +0700 Gear visuals (branch `exp/gear-fx`, local only, not deployed): `pnpm -F web test` 223/223, typecheck and build Passed. Headless Chrome stepped frame by frame: all six items and the Vault Blade, weapons and ward in four directions; pause freezes every effect; nothing is left after a room change, a restart or the end of a rental; reduced motion checked. `GearFx.step` 0.05 to 0.25 ms mean (software rendering). Not run: play by a person, real GPU frame time, a paid rental with the new visuals, the boss hall.

- 2026-12-17 22:45 +0700 Gear visuals live (`a188266f`): shared 24/24, web 223/223, mint 2/2, typecheck and build Passed. T3 review: one major, fixed before the deploy. The third Storm Spear hit on the Vault Warden with no other enemy in reach threw an error and froze the game (an old bug, also in the earlier deploys); the lightning now starts from the boss. Boss hall in headless Chrome with all five items up to the victory, rental end during a burning path, pause, three restarts: no errors. Live paid rental in Brave: minute 1 paid, the spear and the third-hit lightning seen in the Cellar, receipt with a valid proof, no page errors. Not run: the boss in a paid rental, the other four items in a paid rental, a full human run, Firefox and Safari.

- 2026-12-17 23:00 +0700 Boss fight in a paid rental, live (`a188266f`, Brave, renter `?as=spike-A`, owner the demo stall): Passed. Minute 1 paid in 2.7 s. The stage map opened after the Cellar, the Forge and the Reliquary during the rental, and play time did not move on any of them. The Vault Warden fell after 30 spear hits, 10 of them with lightning, also when only the boss was in reach (this froze the game before the fix). Victory, receipt with a valid proof (`0x6aefbb...d2fa`), owner Earned 14 -> 15 CKB, no page errors. A test script pressed the keys, jumped from room 1 to the end of each floor and refilled the hearts once. The fight took about 14 s. Fresh clone of `main` (`01f5113`): install, build, 249 tests Passed. All public links 200 (the explorer answers 429 to scripts), 11 on-chain transactions committed. Not run: a full run by a person, the other four items in a paid rental.

- 2026-12-18 01:45 +0700 Heart inside a pillar fixed, live (`8a71a808`, commit `8a4ca8a`): shared 24/24, web 224/224, typecheck and build Passed. The builder finished a run with rented gear up to the boss and found it: in 2 of the 15 room layouts the heart dropped inside the centre pillar and could not be picked up. A new test checks the heart spot in all 15 layouts. Headless Chrome, scratch build of the same code: walked to the heart with the keyboard in both pillar rooms and two others, picked up every time. Live: health ok, sound served, Armory lists the gear `Authentic` with the Storm Spear open, a free run starts, no page errors. Not run after this fix: the mint tests (code unchanged), a paid rental.

Record each execution here: date, command, result, failures, untested limitations. Keep Not run distinct from Passed.
