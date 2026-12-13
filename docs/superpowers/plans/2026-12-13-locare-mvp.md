# Locare MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a fun 2D pixel dungeon run in the browser where players rent gear (Spore DOB on CKB testnet) by the minute, paid browser-to-browser over Fiber through the public Bottle node, hosted free on Cloudflare Pages.

**Architecture:** One Vite app (`apps/web`) holds the Phaser game, React overlays, the browser Fiber node client (`@fiber-pay/sdk`), CKB reads (CCC) and Cloudflare Pages Functions (`apps/web/functions/api`) with D1. A Node CLI (`tools/mint`) mints gear. Pure logic (combat, rental timing, validation) lives in plain TypeScript modules with unit tests; Phaser and React only wire it up.

**Tech Stack:** TypeScript (strict), pnpm workspaces, Vite, React 19, Phaser 3, Vitest, `@cloudflare/vitest-pool-workers`, Wrangler, Cloudflare D1, `@fiber-pay/sdk@0.3.1`, `@nervosnetwork/fiber-js@0.10.1`, `@ckb-ccc/core`, `@ckb-ccc/spore`.

**Spec:** `docs/PRD.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/DESIGN_SYSTEM.md`, `docs/TESTING.md`. Reference code: official tutorial projects (`https://www.fiber.world/downloads/fiber-channel-payment.zip`, `fiber-encrypted-data-payment.zip`, multi-hop tutorial source) and `docs/research/`.

## Global Constraints
- Testnet only (CKB Pudge, Fiber testnet, invoice `currency: 'Fibt'`). Testnet deploys pre-approved; no mainnet, no real funds.
- Exact versions: `@fiber-pay/sdk@0.3.1`, `@nervosnetwork/fiber-js@0.10.1`, with a pnpm override pinning `@nervosnetwork/fiber-js` under `@fiber-pay/sdk` to `0.10.1` (tutorial: `npm pkg set 'overrides.@fiber-pay/sdk.@nervosnetwork/fiber-js=0.10.1'`).
- Every served page sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`.
- Bottle: address `/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`, pubkey `0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71`.
- Channel funding 500 CKB (`0xba43b7400` shannons), `public: true`; reuse an existing channel to Bottle before opening a new one.
- Amounts: `bigint` shannons in code (1 CKB = 100,000,000), decimal strings on the wire, `0x` hex for Fiber RPC.
- Price per minute 10,000,000 to 1,000,000,000 shannons, multiple of 10,000,000. Max minutes 1-10, default 5.
- Owner heartbeat/inbox poll every 2 s; listing Open only if last heartbeat <= 15,000 ms old.
- Tick every 60 s of active play (pause, menus, death screen, hidden tab do not count); invoice wait max 10 s; gear grace 20 s; gear fades only after the current room is cleared.
- Owner invoice: `payment_preimage` random 32 bytes, `hash_algorithm: 'sha256'`, `allow_trampoline_routing: true`, `expiry: '0x258'` (600 s), description `Locare <rentalId> min <n>`.
- API error shape `{ "error": { "code": "UPPER_SNAKE", "message": "..." } }`.
- Game internal resolution 320x180, integer scaling, nearest-neighbor; every tunable number from GDD lives in `apps/web/src/game/tuning.ts`.
- UI uses tokens from DESIGN_SYSTEM.md only (CSS variables in `apps/web/src/ui/theme.css`); every screen ships empty/loading/error states.
- No secrets in repo or bundle; secret names: `ADMIN_MINT_PRIVATE_KEY` (local `.env` for `tools/mint`), `API_KEY_PEPPER` (Cloudflare secret).
- Fiber code (`apps/web/src/fiber/`, `@fiber-pay/sdk`, fiber-js WASM) is loaded only through dynamic `import()` from Armory, Stall or onboarding; the Play button and the base-kit run never load it (F-01 offline).
- pnpm override lives in root `package.json` `pnpm.overrides`: `{ "@fiber-pay/sdk>@nervosnetwork/fiber-js": "0.10.1" }`; exact versions, no caret.
- Content-Security-Policy ships from Task 1: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://testnet.ckbapp.dev https://testnet.ckb.dev wss://bottle.fiber.channel; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'`.
- Every task is marked **core** or **stretch**. Stretch tasks are cut automatically if Build is behind at 50% (2026-12-15 23:49 +0700).

## Review Focus
1. **Owner tab in background**: browsers throttle timers in hidden tabs, so the owner heartbeat may slow and the listing may flicker to Closed. Expectation: the stall shows a "Keep this tab visible to earn" banner when `document.hidden`, and the loop schedules by elapsed time since the last success. Test added in Task 12.
2. **Renter reloads the page mid-rental**: expectation: never charged twice for the same minute. Posting the same `minute` twice returns the same `requestId`. Test added in Task 9.
3. **Laptop sleep or huge frame delta during a run**: expectation: time asleep counts as pause, not as played minutes. Active-play timer treats any single delta above 1,000 ms as 0. Test added in Task 14.
4. **Channel balance drops below the next minute's price mid-run** (spent in another tab, or fees): expectation: payment fails cleanly, gear fades after the room, no retry loop. Test added in Task 14.
5. **Same identity open in two tabs**: expectation: the second tab refuses to start the node and shows "Locare is open in another tab" (Web Locks `navigator.locks.request('locare-node', { ifAvailable: true }, ...)`). Test added in Task 12.

---

## Phase A: Setup and spikes (core, target done 2026-12-14 14:49 +0700)

### Task 0: Repo bootstrap and workspace (core, 1.5 h)

**Files:**
- Create: `.gitignore`, `.nvmrc`, `pnpm-workspace.yaml`, `package.json`, `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/tsconfig.json`, `apps/web/index.html`, `apps/web/src/main.tsx`, `packages/shared/package.json`, `packages/shared/src/amounts.ts`
- Test: `packages/shared/src/amounts.test.ts`
- Modify: `docs/CODE_STYLE.md` and `docs/TESTING.md` "Verified commands"

**Interfaces:**
- Produces: `ckbToShannons(ckb: string): bigint`, `shannonsToHex(v: bigint): HexString`, `hexToShannons(h: string): bigint`, `formatCkb(v: bigint): string` from `@locare/shared/amounts` (`HexString` = `` `0x${string}` ``).

- [ ] **Step 1:** With the user's consent (asked at plan approval), commit the current docs as the initial commit on `master`, add `.worktrees/` to `.gitignore`, then create worktree `.worktrees/locare-mvp` on branch `feat/locare-mvp` (using-git-worktrees skill; prefer a native worktree tool). Root duplicates `fiber-hackathon-*.md` are removed only if the user confirms (copies already in `docs/research/`).
- [ ] **Step 2: Write failing tests** in `amounts.test.ts`:
```ts
expect(ckbToShannons('500')).toBe(50_000_000_000n)
expect(shannonsToHex(50_000_000_000n)).toBe('0xba43b7400')
expect(ckbToShannons('0.1')).toBe(10_000_000n)
expect(() => ckbToShannons('1.123456789')).toThrow()   // more than 8 decimals
expect(() => ckbToShannons('-1')).toThrow()
expect(formatCkb(150_000_000n)).toBe('1.5')
expect(hexToShannons('0x5f5e100')).toBe(100_000_000n)
```
- [ ] **Step 3:** Run `pnpm -F @locare/shared test` -> FAIL (module missing).
- [ ] **Step 4:** Implement with `BigInt` only (no floats).
- [ ] **Step 5:** Run `pnpm -r test` -> PASS; `pnpm -r typecheck` and `pnpm -F web build` succeed. Record both commands in CODE_STYLE.md and TESTING.md "Verified commands" only after they pass.
- [ ] **Step 6:** Commit `chore: bootstrap workspace and amounts helpers`.

### Task 1: Spike S-4 hosted shell with cross-origin isolation (core, 2 h)

**Files:**
- Create: `apps/web/public/_headers`, `apps/web/wrangler.toml`, `apps/web/functions/api/health.ts`, `apps/web/schema.sql` (full schema from DATABASE.md)
- Test: `apps/web/functions/api/health.test.ts` (Vitest + `wrangler` `getPlatformProxy` local D1 with `schema.sql` loaded in `beforeAll`; Tasks 5, 8, 9 follow the same pattern and call handlers directly)

**Interfaces:**
- Produces: `GET /api/health` -> `{ api: 'ok', db: 'ok' | 'error' }`; D1 binding name `DB`.

- [ ] **Step 1: Failing test:** `GET /api/health` returns 200 and `{ api: 'ok', db: 'ok' }` with a local D1.
- [ ] **Step 2:** Run `pnpm -F web test functions` -> FAIL.
- [ ] **Step 3:** Implement handler (`SELECT 1` on `env.DB`); `_headers` sets COOP/COEP and the Global Constraints CSP for `/*`.
- [ ] **Step 4:** Tests PASS. The user runs `wrangler login` once (their own account). Then `wrangler d1 create locare`, `wrangler d1 execute locare --remote --file schema.sql`, `wrangler pages deploy dist`.
- [ ] **Step 5: Verify on the hosted URL:** browser console `crossOriginIsolated === true`; `/api/health` OK. Record URL in DEPLOYMENTS.md. If headers fail: fallback per ARCHITECTURE S-4 and note in STATE.md.
- [ ] **Step 6:** Commit `feat: cloudflare pages shell with COOP/COEP and health`.

### Task 2: Spike S-1/S-2/S-3 browser Fiber client (core, 4 h)

**Files:**
- Create: `apps/web/src/fiber/profile.ts`, `node.ts`, `channel.ts`, `invoice.ts`, `payment.ts`, `bottle.ts` (all in `apps/web/src/fiber/`), `apps/web/src/dev/SpikePage.tsx` (route `/spike`, removed before demo)
- Test: `apps/web/src/fiber/channel.test.ts`, `apps/web/src/fiber/invoice.test.ts`

**Interfaces:**
- Consumes: `shannonsToHex`, `ckbToShannons` (Task 0).
- Produces:
  - `loadOrCreateProfile(storageKey: string): Profile`, `Profile = { fiberKey: HexString; ckbKey: HexString; identifier: string }`
  - `startNode(profile: Profile): Promise<{ node: FiberBrowserNode; pubkey: HexString; fundingAddress: string }>`
  - `ensureChannel(node, onState: (s: ChannelStage) => void): Promise<ChannelInfo>`; `ChannelStage` = the six `state_name` values (`NEGOTIATING_FUNDING` ... `CHANNEL_READY`)
  - `findReusableChannel(channels: ChannelInfo[], peerPubkey: HexString): ChannelInfo | undefined`
  - `createMinuteInvoice(node, amount: bigint, rentalId: string, minute: number): Promise<{ invoice: string; paymentHash: HexString; lastHop: LastHop }>`
  - `validateOwnerInvoice(parsed: ParsedInvoice, expected: { amount: bigint; payeePubkey: HexString }): { ok: true } | { ok: false; code: 'INVOICE_MISMATCH' }`
  - `payMinuteInvoice(node, invoice: string, lastHop: LastHop, maxFee: bigint): Promise<{ status: 'Success' | 'Failed'; paymentHash: HexString; preimage?: HexString; fee?: bigint }>`
  - `BOTTLE = { address, pubkey }` from Global Constraints.

- [ ] **Step 1: Failing tests:**
  - `findReusableChannel` returns the channel whose `pubkey` (with or without `0x`) equals Bottle's and whose state is not closed; returns `undefined` when only closed channels exist.
  - `validateOwnerInvoice` returns `INVOICE_MISMATCH` when the amount differs by 1 shannon, when currency is not `Fibt`, or when the payee pubkey differs; returns `ok` when all match.
- [ ] **Step 2:** Run `pnpm -F web test fiber` -> FAIL.
- [ ] **Step 3:** Add deps to `apps/web`: `@locare/shared: workspace:*`, exact `@fiber-pay/sdk@0.3.1`, `@nervosnetwork/fiber-js@0.10.1` plus the root `pnpm.overrides` pin. Implement using the tutorial code paths (`FiberBrowserNode`, `RawKeyCredentialProvider`, `scriptToAddress`, `connectPeer`, `openChannel`, `listChannels`, `newInvoice`, `parseInvoice`, `sendPayment` with `trampoline_hops: [BOTTLE.pubkey]` and the last-hop hint, `waitForPayment`). Confirm exact SDK names against the downloaded tutorial projects; if the SDK differs, update this Interfaces block and say so in the commit.
- [ ] **Step 4:** Unit tests PASS.
- [ ] **Step 5: Spike run (manual, testnet, from the hosted Pages URL, not only localhost):** deploy `/spike` to Cloudflare Pages first so WASM workers, CSP and WSS to Bottle are proven on the real origin; two browser profiles, each funded from the faucet (> 500 CKB), each `ensureChannel` -> `CHANNEL_READY`; profile B creates a 1 CKB minute invoice; profile A pays it -> `Success` with preimage; `sha256(preimage) === paymentHash`. Record in DEPLOYMENTS.md: channel open time, Bottle contribution, receiving limit of a fresh owner channel (expected about 150 CKB), fee for a 1 CKB payment, payment latency. Record S-1, S-2, S-3 pass/fail in TESTING.md Results.
- [ ] **Step 6: Gate:** if S-1 fails after the 4 h time box, stop and report to the user with the ARCHITECTURE fallback before Phase B.
- [ ] **Step 7:** Commit `feat: browser fiber node client (spikes S-1..S-3)`.

## Phase B: Walking skeleton (core, target deployed 2026-12-15 17:00 +0700)

### Task 3: Game shell, scaling, tuning (core, 3 h)

**Files:**
- Create: `apps/web/src/game/tuning.ts`, `scale.ts`, `GameRoot.ts`, `scenes/BootScene.ts`, `scenes/TitleScene.ts`, `scenes/RunScene.ts`, `scenes/SummaryScene.ts` (under `apps/web/src/game/`), `apps/web/src/ui/App.tsx`, `apps/web/src/ui/theme.css`
- Test: `apps/web/src/game/scale.test.ts`, `apps/web/src/game/tuning.test.ts`

**Interfaces:**
- Produces: `computeScale(viewportW: number, viewportH: number): number` (largest integer k with 320k <= W and 180k <= H, minimum 1); `TUNING` with every GDD number; `gameEvents` emitter with `run:start`, `run:end`, `room:cleared`, `pause`, `resume`.

- [ ] **Step 1: Failing tests:** `computeScale(1280,720) === 4`, `computeScale(1920,1080) === 6`, `computeScale(1000,700) === 3`, `computeScale(200,100) === 1`; tuning invariants: i-frames window (50-250 ms) inside the dodge (300 ms); boss thresholds 0.60 > 0.25.
- [ ] **Step 2:** FAIL. **Step 3:** Implement; Phaser `pixelArt: true`, `roundPixels: true`; theme.css holds DESIGN_SYSTEM tokens.
- [ ] **Step 4:** Tests PASS; `pnpm -F web dev` shows Title -> Run (empty room) -> Summary.
- [ ] **Step 5:** Commit `feat: game shell with integer scaling and tuning`.

### Task 4: Player controller and combat rules (core, 4 h)

**Files:**
- Create: `apps/web/src/game/logic/combat.ts`, `apps/web/src/game/logic/input-buffer.ts`, `apps/web/src/game/entities/Player.ts`
- Test: `apps/web/src/game/logic/combat.test.ts`, `apps/web/src/game/logic/input-buffer.test.ts`

**Interfaces:**
- Produces: `isInvulnerable(p: PlayerTimers, nowMs: number): boolean` (50-250 ms after dodge start, or within 800 ms after hurt); `nextCombo(step: 0|1|2, sinceLastSwingMs: number): { step: 0|1|2; damage: 1|2 }` (damages 1, 1, 2; resets after a gap above 500 ms, *tune*); `InputBuffer` with `push(action, t)` and `consume(action, t): boolean` (120 ms window).

- [ ] **Step 1: Failing tests:** hit 40 ms after dodge start -> vulnerable; 100 ms -> invulnerable; 260 ms -> vulnerable; within 800 ms after hurt -> invulnerable; combo damages `[1,1,2]` then back to 1; attack pressed 100 ms before dodge end is consumed at dodge end, 130 ms before is dropped.
- [ ] **Step 2:** FAIL. **Step 3:** Implement; `Player.ts` maps WASD/arrows, J/left mouse, K/Space, L/right mouse, Esc/P to the logic with `TUNING`.
- [ ] **Step 4:** PASS; manual: move, combo, dodge feel at 60 fps.
- [ ] **Step 5:** Commit `feat: player controller with dodge i-frames and combo`.

### Task 5: API core: devices, auth, rate limits (core, 2.5 h)

**Files:**
- Create: `apps/web/functions/api/_lib/errors.ts`, `_lib/auth.ts`, `_lib/rate-limit.ts`, `apps/web/functions/api/devices.ts`; add table `rate_limits(key TEXT, window_start INTEGER, count INTEGER, PRIMARY KEY (key, window_start))` to `schema.sql` and DATABASE.md
- Test: `apps/web/functions/api/devices.test.ts`

**Interfaces:**
- Produces: `apiError(code: string, message: string, status: number): Response`; `requireDevice(req, env): Promise<{ deviceId: string; fiberPubkey: HexString } | Response>` (401 `UNAUTHORIZED`); `rateLimit(env, key: string, limit: number, windowSec: number): Promise<boolean>`; `POST /api/devices { fiberPubkey }` -> `{ apiKey }` (32 random bytes hex; stored as SHA-256 of `API_KEY_PEPPER` + key).

- [ ] **Step 1: Failing tests:** valid pubkey -> 200 with a 64-hex `apiKey`; pubkey not matching `^0x0[23][0-9a-f]{64}$` -> 400 `BAD_PUBKEY`; 6th registration from one IP within an hour -> 429 `RATE_LIMITED`; unknown API key -> 401; error bodies match the error shape.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: device registration, auth and rate limits`.

### Task 6: Gear chain reads and DOB content (core, 2.5 h)

**Files:**
- Create: `packages/shared/src/gear.ts`, `apps/web/src/chain/client.ts`, `apps/web/src/chain/gear.ts`
- Test: `packages/shared/src/gear.test.ts`

**Interfaces:**
- Produces: `GEAR_CATALOG` (ids `ember-keris`, `storm-spear`, `rattan-ward`, stretch `wind-sandals`, `lantern-of-echoes`; rarity and slot from GDD section 9); `buildGearContent(g: { gear: GearId; v: 1; rarity: Rarity; slot: Slot; edition: number }): string` (JSON keys in order `game, gear, v, rarity, slot, edition`, `game: "locare"`); `parseGearContent(bytes: Uint8Array): GearContent | null` (null unless `game === 'locare'` and `gear` is in the catalog; unknown keys ignored); `listLocareGear(clusterId: HexString): Promise<GearItem[]>`; `getSporeLockHash(sporeId: HexString): Promise<HexString | null>` (CCC on `VITE_CKB_RPC_URL`).

- [ ] **Step 1: Failing tests:** `buildGearContent({gear:'storm-spear',v:1,rarity:'epic',slot:'weapon',edition:3})` equals `'{"game":"locare","gear":"storm-spear","v":1,"rarity":"epic","slot":"weapon","edition":3}'`; `parseGearContent` of its bytes returns the object; `{"game":"other",...}` -> null; unknown gear id -> null; invalid JSON -> null.
- [ ] **Step 2:** FAIL. **Step 3:** Implement; chain reads use `@ckb-ccc/spore`. **Step 4:** PASS. **Step 5:** Commit `feat: gear catalog, DOB content and chain reads`.

### Task 7: Mint tool and launch gear on testnet (core, 2 h)

**Files:**
- Create: `tools/mint/package.json`, `tools/mint/src/create-cluster.ts`, `tools/mint/src/mint-gear.ts`, `tools/mint/.env.example` (`ADMIN_MINT_PRIVATE_KEY=`, `CKB_RPC_URL=`)

**Interfaces:**
- Consumes: `buildGearContent` (Task 6).
- Produces: `pnpm -F mint cluster` prints the cluster ID; `pnpm -F mint gear --gear storm-spear --edition 1 --to <ckt1...>` prints tx hash and spore ID.

- [ ] **Step 1:** Implement with CCC `spore.createSporeCluster` / `createSpore` (cluster mode) and `SignerCkbPrivateKey` from `ADMIN_MINT_PRIVATE_KEY`; refuse to run unless the RPC URL is a testnet URL.
- [ ] **Step 2: Run on testnet:** fund the admin address from the faucet; create the cluster; mint `storm-spear`, `ember-keris`, `rattan-ward` to the demo owner addresses (from Task 2 profiles).
- [ ] **Step 3: Verify:** explorer shows each Spore with the cluster ID; `listLocareGear(clusterId)` returns 3 items. Record cluster ID, tx hashes and addresses in DEPLOYMENTS.md; set `VITE_LOCARE_CLUSTER_ID`.
- [ ] **Step 4:** Commit `feat: gear mint tool; launch gear minted on testnet` (no keys in the commit).

### Task 8: Stalls API with ownership proof and heartbeat (core, 3 h)

**Files:**
- Create: `apps/web/functions/api/stalls/[sporeId].ts`, `apps/web/functions/api/gear.ts`, `apps/web/functions/api/owner/inbox.ts`, `apps/web/functions/api/_lib/ckb.ts`
- Test: `apps/web/functions/api/stalls.test.ts`

**Interfaces:**
- Consumes: `requireDevice`, `apiError` (Task 5); Spore lock lookup (server copy in `_lib/ckb.ts` with injectable fetch).
- Produces: `PUT /api/stalls/:sporeId { pricePerMin, status: 'open'|'closed', fiberPubkey, nonce, signature }`; `GET /api/gear` -> listings, `status: 'open'` only with a fresh heartbeat; `GET /api/owner/inbox` -> refreshes `last_heartbeat_at` for the device's stalls and returns their `requested` ticks. Signature: CCC message signing over `locare:stall:${sporeId}:${pricePerMin}:${status}:${fiberPubkey}:${nonce}`; verify, then require the signer's lock hash to equal the Spore's on-chain lock hash.

- [ ] **Step 1: Failing tests** (chain fetch stubbed): non-owner signature -> 403 `NOT_OWNER`; price 5,000,000 or 1,010,000,000 or 15,000,000 -> 400 `INVALID_PRICE`; replayed nonce -> 409 `STALE_NONCE`; valid -> 200; heartbeat 16 s old shows `closed` in `GET /api/gear`, 14 s old shows `open`; `GET /api/gear` never returns `owner_device_id`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: stalls API with on-chain ownership proof and heartbeat`.

### Task 9: Rentals and ticks API (core, 3 h)

**Files:**
- Create: `apps/web/functions/api/rentals/index.ts`, `rentals/[id]/ticks/index.ts`, `rentals/[id]/ticks/[n].ts`, `rentals/[id]/ticks/[n]/proof.ts`, `apps/web/functions/api/owner/invoices.ts`, `apps/web/functions/api/stalls/me/earnings.ts`, `apps/web/functions/api/_lib/ticks.ts`
- Test: `apps/web/functions/api/rentals.test.ts`

**Interfaces:**
- Produces: endpoints exactly as ARCHITECTURE.md Interfaces, except `POST /api/owner/invoices` takes `{ requestId, invoice, paymentHash, lastHop }` and the API stores `paymentHash` from the owner; tick states `requested -> invoiced -> paid | failed | not_charged`; a `requested` tick older than 10 s with no invoice reads as `not_charged`; `verifyProof(paymentHash: HexString, preimage: HexString): Promise<boolean>` (SHA-256 via Web Crypto).

- [ ] **Step 1: Failing tests:**
  - rental on a closed/stale listing -> 409 `OWNER_OFFLINE`; on a Spore whose lock changed -> 409 `OWNER_CHANGED`.
  - ticks sequential: minute 2 before minute 1 -> 400; minute 6 with `maxMinutes: 5` -> 409 `BUDGET_REACHED`.
  - **(Review Focus 2)** posting minute 1 twice returns the same `requestId` and creates one row.
  - owner posting an invoice for another owner's request -> 404.
  - tick with no invoice after 10 s reads as `not_charged`.
  - proof is checked against the payment hash the **owner** posted, never a renter-supplied hash: a renter posting a self-made `{paymentHash, preimage}` pair that differs from the stored hash -> 400 `BAD_PROOF`; `sha256(preimage) !== stored hash` -> 400 `BAD_PROOF`; valid -> `paid`.
  - renter B reading renter A's tick -> 404.
  - owner changes price mid-rental -> tick amount unchanged.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: rentals, minute ticks and payment proofs API`.

### Task 10: Onboarding flow UI (core, 3 h)

**Files:**
- Create: `apps/web/src/ui/onboarding/onboarding-machine.ts`, `apps/web/src/ui/onboarding/Onboarding.tsx`, `apps/web/src/ui/components/StageList.tsx`, `Button.tsx`, `Panel.tsx`, `apps/web/src/fiber/balance.ts`
- Test: `apps/web/src/ui/onboarding/onboarding-machine.test.ts`

**Interfaces:**
- Consumes: Task 2 fiber functions; `POST /api/devices`.
- Produces: `onboardingReducer(state: OnboardingState, ev: OnboardingEvent): OnboardingState` with steps `wallet -> funds -> connect -> channel -> register -> ready` and `error` with a step-specific code; `useFiberSession(): { node, pubkey, apiKey, channel, status }` (one instance per tab); `watchCkbBalance(address, onBalance)` polling `get_cells_capacity` every 5 s while visible.

- [ ] **Step 1: Failing tests:** `funds` does not advance while balance < 501 CKB (500 + 1 fee buffer) and advances at >= 501; `channel` maps each of the six `state_name` values to progress; an error in `connect` keeps earlier steps done and offers retry; a restored profile with a ready channel jumps to `register` (or `ready` if already registered).
- [ ] **Step 2:** FAIL. **Step 3:** Implement UI per DESIGN_SYSTEM W4 (faucet link https://faucet.nervos.org/, copy button, "Waiting for funds..."). **Step 4:** PASS + manual with a fresh profile on testnet. **Step 5:** Commit `feat: fiber onboarding flow`.

### Task 11: Armory and budget screens (core, 3 h)

**Files:**
- Create: `apps/web/src/ui/armory/Armory.tsx`, `apps/web/src/ui/armory/Budget.tsx`, `apps/web/src/ui/components/GearCard.tsx`, `StatusPill.tsx`, `apps/web/src/rental/budget.ts`
- Test: `apps/web/src/rental/budget.test.ts`

**Interfaces:**
- Consumes: `GET /api/gear`, `listLocareGear`, `GEAR_CATALOG`.
- Produces: `maxCost(pricePerMin: bigint, minutes: number): bigint`; `maxAffordableMinutes(spendable: bigint, pricePerMin: bigint, feeReservePerMin: bigint): number` (0-10); Armory lists only Spores in the Locare cluster with the "Authentic" badge.

- [ ] **Step 1: Failing tests:** `maxCost(100_000_000n, 5) === 500_000_000n`; `maxAffordableMinutes(350_000_000n, 100_000_000n, 1_000_000n) === 3`; never above 10; 0 when one minute is unaffordable (Budget disables Start with "Not enough channel balance").
- [ ] **Step 2:** FAIL. **Step 3:** Implement screens with empty/loading/error states; slider default 5. **Step 4:** PASS + manual. **Step 5:** Commit `feat: armory and budget screens`.

### Task 12: Owner stall and invoice inbox loop (core, 3 h)

**Files:**
- Create: `apps/web/src/ui/stall/Stall.tsx`, `apps/web/src/owner/inbox-loop.ts`, `apps/web/src/fiber/tab-lock.ts`
- Test: `apps/web/src/owner/inbox-loop.test.ts`, `apps/web/src/fiber/tab-lock.test.ts`

**Interfaces:**
- Consumes: `createMinuteInvoice` (Task 2), stalls/inbox/invoices endpoints (Tasks 8-9), `listLocareGear`.
- Produces: `startInboxLoop(deps: { fetchInbox, createInvoice, postInvoice, now, isHidden }): { stop(): void; state(): { visibilityWarning: boolean } }` (poll every 2 s; one invoice per `requestId`); the 2 s timer runs in a dedicated Worker (`apps/web/src/owner/inbox-timer.worker.ts`) that posts ticks to the page, because hidden-tab main-thread timers are throttled; `acquireTabLock(): Promise<boolean>` via `navigator.locks.request('locare-node', { ifAvailable: true }, ...)`.

- [ ] **Step 1: Failing tests:** two inbox responses with the same `requestId` create exactly one invoice; invoice amount equals the request amount; a failing `postInvoice` is retried once on the next poll, not in a tight loop; **(Review Focus 5)** `acquireTabLock` returns false when the lock is held (mocked `navigator.locks`); **(Review Focus 1)** `state().visibilityWarning` is true while `isHidden()` returns true.
- [ ] **Step 2:** FAIL. **Step 3:** Implement Stall screen per W6: owned gear, price field (0.1-10 step 0.1), Open/Closed toggle (signs the stall update), live earnings, receiving capacity from the Bottle channel's remote balance, "Keep this tab open to earn" banner. **Step 4:** PASS + manual. **Step 5:** Commit `feat: owner stall with invoice inbox loop`.

### Task 13: Storm Spear effect and rental bridge in game (core, 2.5 h)

**Files:**
- Create: `apps/web/src/game/logic/gear-effects.ts`, `apps/web/src/game/rental-state.ts`, `apps/web/src/game/hud/RentalMeter.ts`
- Test: `apps/web/src/game/logic/gear-effects.test.ts`

**Interfaces:**
- Produces: `chainTargets(originId: string, enemies: { id: string; pos: Vec2 }[], maxTargets: number, radius: number): string[]` (nearest first, excluding `originId`; game calls it with 3 and 60); `rentalState: { gearId: GearId | null; active: boolean; fading: boolean; minutesPaid: number; pending: boolean }` read by the game (the game never imports `fiber/`).

- [ ] **Step 1: Failing tests:** every 3rd Storm Spear hit triggers a chain; at most 3 enemies within 60 px, nearest first; an enemy at 61 px is ignored; with `rentalState.active === false` the effect never triggers.
- [ ] **Step 2:** FAIL. **Step 3:** Implement Storm Spear (range 34 px, 2 dmg, 0.35 s, chain 2 dmg) and the HUD meter (ring over 60 s, "+1 min" float, amber pulse when `pending`). **Step 4:** PASS. **Step 5:** Commit `feat: storm spear effect and rental HUD`.

### Task 14: Rental session runtime (core, 3 h)

**Files:**
- Create: `apps/web/src/rental/active-timer.ts`, `apps/web/src/rental/session.ts`
- Test: `apps/web/src/rental/active-timer.test.ts`, `apps/web/src/rental/session.test.ts`

**Interfaces:**
- Consumes: `payMinuteInvoice`, `validateOwnerInvoice` (Task 2); rentals API (Task 9); `rentalState` (Task 13); `gameEvents` (Task 3).
- Produces: `ActiveTimer` with `tick(deltaMs: number, playing: boolean): void` and `elapsedMs`; `RentalSession` with `start(): Promise<void>`, `onRoomCleared(): void`, `end(): Promise<ReceiptRow[]>`; `ReceiptRow = { minute: number; status: 'paid' | 'failed' | 'not_charged'; paymentHash?: HexString; preimage?: HexString; fee?: bigint }`.

- [ ] **Step 1: Failing tests** (fake clock, fake API, fake node; `maxFee` per minute = 1% of the minute price, measured fee was 0.5%):
  - minute 1 paid at run start; minute 2 at 60,000 ms of active play.
  - a 120,000 ms pause adds 0 active time and no tick.
  - **(Review Focus 3)** a single 30,000 ms delta counts as 0.
  - `maxMinutes: 3`, 150 s played -> exactly 3 payments.
  - minute 1 fails (no invoice or payment failed) -> `rentalState.active` never becomes true; the run continues with the base kit and nothing is charged.
  - from minute 2 on: invoice not ready within 10 s -> no payment, `pending` true, gear works until `onRoomCleared`, then `fading` and inactive; no further ticks.
  - **(Review Focus 4)** payment `Failed` -> one immediate retry, then the same graceful fade; no retry loop.
  - invoice failing `validateOwnerInvoice` -> not paid, row `failed`.
  - success posts the proof and increments `rentalState.minutesPaid`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: rental session runtime with graceful fade`.

### Task 15: Run summary with receipt (core, 1.5 h)

**Files:**
- Create: `apps/web/src/ui/summary/Summary.tsx`, `apps/web/src/ui/components/ReceiptList.tsx`, `apps/web/src/rental/receipt.ts`
- Test: `apps/web/src/rental/receipt.test.ts`

**Interfaces:**
- Consumes: `ReceiptRow[]` (Task 14).
- Produces: `summarizeReceipt(rows: ReceiptRow[]): Promise<{ paidMinutes: number; spent: bigint; fees: bigint; allProofsValid: boolean }>`.

- [ ] **Step 1: Failing tests:** 3 paid rows at 1 CKB with fee 1,000,000 each -> `paidMinutes 3`, `spent 300_000_000n`, `fees 3_000_000n`; a row whose preimage does not hash to its paymentHash -> `allProofsValid false`; `not_charged` rows add nothing.
- [ ] **Step 2:** FAIL. **Step 3:** Implement W5 copy. **Step 4:** PASS. **Step 5:** Commit `feat: run summary with payment proofs`.

### Task 16: Walking skeleton deploy and golden-path check (core, 2 h, by 2026-12-15 17:00 +0700)

**Files:**
- Modify: `apps/web/wrangler.toml`, `docs/hackathon/DEPLOYMENTS.md`, `docs/hackathon/STATE.md`, `docs/TESTING.md`

- [ ] **Step 1:** `pnpm -r test` PASS; `pnpm -F web build` succeeds.
- [ ] **Step 2:** Deploy (`wrangler pages deploy`), apply schema to remote D1, set `API_KEY_PEPPER` secret and `VITE_*` vars.
- [ ] **Step 3: Golden path on the hosted URL** with two profiles: owner opens a stall for Storm Spear; renter onboards, rents 2 minutes, plays, 2 minutes paid, summary shows 2 valid proofs; owner earnings +2 CKB; owner closes tab -> listing Closed within 15 s.
- [ ] **Step 4:** Record results in TESTING.md Results and a checkpoint row in STATE.md.
- [ ] **Step 5:** Commit `chore: walking skeleton deployed`.

## Phase C: Make it fun (core, target 2026-12-17 08:49 +0700)

### Task 17: Enemies with telegraphs (core, 5 h)

**Files:**
- Create: `apps/web/src/game/logic/enemy-ai.ts`, `apps/web/src/game/entities/enemies/MossCrawler.ts`, `LanternWisp.ts`, `RustHound.ts`, `ShieldGolem.ts`
- Test: `apps/web/src/game/logic/enemy-ai.test.ts`

**Interfaces:**
- Produces: `enemyStep(e: EnemyState, ctx: { playerPos: Vec2; nowMs: number }): EnemyState` (`idle -> chase | keepDistance -> telegraph -> attack -> recover`); `frontalBlock(facing: Vec2, hitFrom: Vec2): boolean` (blocks within 90 degrees of facing).

- [ ] **Step 1: Failing tests:** telegraph durations (Crawler 500 ms, Wisp 600 ms, Hound 450 ms, Golem 600 ms) always precede damage; Wisp fires at most once per 3 s and keeps distance; Golem blocks from the front, takes damage from behind; HP 3/2/4/8.
- [ ] **Step 2:** FAIL. **Step 3:** Implement entities with 60 ms hit flash and 40 px knockback. **Step 4:** PASS + manual. **Step 5:** Commit `feat: enemies with readable telegraphs`.

### Task 18: Rooms, floors, waves (core, 4 h)

**Files:**
- Create: `apps/web/src/game/logic/run-builder.ts`, `apps/web/src/game/rooms/templates.ts` (12 templates, 20x11 tiles), `apps/web/src/game/scenes/RoomController.ts`
- Test: `apps/web/src/game/logic/run-builder.test.ts`

**Interfaces:**
- Produces: `buildRun(seed: number): { floors: { name: 'Cellar' | 'Forge' | 'Reliquary'; rooms: RoomPlan[] }[] }` (rooms 4-5 / 5 / 5-6; enemies per room 3-5 / 4-7 / 5-8 in 1-2 waves); `rollHeartDrop(rng: () => number): boolean` (25%); guaranteed full heart in the last room before the boss; `room:cleared` event feeds `RentalSession.onRoomCleared`.

- [ ] **Step 1: Failing tests:** same seed -> identical run; two known different seeds -> different room orders; counts within ranges for 100 seeds; last room before the boss always has the heart.
- [ ] **Step 2:** FAIL. **Step 3:** Implement door lock/unlock and wave spawns. **Step 4:** PASS + manual full run. **Step 5:** Commit `feat: seeded floors, rooms and waves`.

### Task 19: Vault Warden boss (core, 4 h)

**Files:**
- Create: `apps/web/src/game/logic/boss.ts`, `apps/web/src/game/entities/VaultWarden.ts`
- Test: `apps/web/src/game/logic/boss.test.ts`

**Interfaces:**
- Produces: `bossPhase(hp: number, maxHp: number): 1 | 2 | 3` (2 below 60%, 3 below 25%); `BossScheduler.next(nowMs: number): BossAttack | null` (never starts an attack while one is active).

- [ ] **Step 1: Failing tests:** with maxHp 60: hp 37 -> 1, 35 -> 2, 14 -> 3; no overlapping attacks across 10,000 simulated ms; phase 2 spawns exactly 2 Moss Crawlers once; every attack wind-up >= 400 ms.
- [ ] **Step 2:** FAIL. **Step 3:** Implement sweep, charge, 8-projectile ring, phase-3 music layer hook. **Step 4:** PASS + manual. **Step 5:** Commit `feat: vault warden boss`.

### Task 20: Juice, audio, settings, first-room prompts (core, 4 h)

**Files:**
- Create: `apps/web/src/game/fx/juice.ts`, `apps/web/src/game/audio/sound.ts`, `apps/web/src/ui/settings/Settings.tsx`, `apps/web/src/settings.ts`
- Test: `apps/web/src/settings.test.ts`, `apps/web/src/game/fx/juice.test.ts`

**Interfaces:**
- Produces: `loadSettings(): Settings` / `saveSettings(s: Settings): void` (localStorage; `master` 1, `music` 0.6, `sfx` 0.8, `shake: 'off' | 'low' | 'full'` default `'full'`, `flashes` default true, `alwaysShowPrompts` false); with `prefers-reduced-motion: reduce` defaults become `shake: 'off'`, `flashes: false`; `shakeAmplitude(kind: 'kill' | 'hurt' | 'boss', setting): number` (0 when off); hit-stop 50 ms hit / 90 ms kill.

- [ ] **Step 1: Failing tests:** defaults; reduced-motion defaults; `shakeAmplitude(kind, 'off') === 0` for all kinds; round-trip through storage; corrupted storage falls back to defaults.
- [ ] **Step 2:** FAIL. **Step 3:** Implement the GDD section 6 juice checklist, SFX set + 2 music loops (sources per the approved asset decision), one coin chime per paid minute, room-1 key prompts. **Step 4:** PASS + manual. **Step 5:** Commit `feat: juice, audio and settings`.

### Task 21: Art pass and remaining launch gear (core, 6 h)

**Files:**
- Create: `apps/web/public/assets/**`, `apps/web/public/assets/LICENSES.md`
- Modify: `apps/web/src/game/logic/gear-effects.ts`
- Test: extend `apps/web/src/game/logic/gear-effects.test.ts`

**Interfaces:**
- Produces: `fireTrailTicks(durationMs: 1500, tickMs: 500): number` (damage ticks for an enemy standing in the trail); `reflects(shieldFacing: Vec2, projectileDir: Vec2): boolean` (inside a 120 degree arc); `BLOCK_SPEED_MULTIPLIER = 0.6`.

- [ ] **Step 1: Failing tests:** an enemy standing in the fire trail takes 3 damage ticks over 1.5 s; Rattan Ward reflects a projectile 50 degrees off facing, not 70; move speed multiplier 0.6 while blocking.
- [ ] **Step 2:** FAIL. **Step 3:** Implement Ember Keris (4-hit combo 0.2 s/swing, 1 dmg, fire trail on dodge) and Rattan Ward; integrate CC0 tiles/characters after verifying each license (listed in LICENSES.md), own 16x16 gear sprites with 1 px outline, palette pass, self-hosted Pixelify Sans, logo. **Step 4:** PASS + manual visual check at 1280x720 and 1920x1080. **Step 5:** Commit `feat: art pass, ember keris and rattan ward`.

## Phase D: Stretch (cut automatically if behind at 2026-12-15 23:49 +0700)

- **Task S1 (stretch, F-13, 3 h):** Wind Sandals (one extra dodge before cooldown) and Lantern of Echoes (telegraphs 150 ms earlier, next-room enemy count). Tests: second dodge allowed exactly once before cooldown; telegraph start shifted by 150 ms.
- **Task S2 (stretch, F-14, 2 h):** cooperative channel close from Settings (`shutdownChannel({ force: false })`, poll `listChannels({ include_closed: true })` until `CLOSED`, show refund tx). Test: close blocked while a rental is active.
- **Task S3 (stretch, F-15, 1.5 h):** gamepad mapping per GDD section 4. Test: mapping covers move, attack, dodge, gear skill, pause.
- **Task S4 (stretch, F-16, 4 h):** cWBTC price option (UDT channel with `funding_udt_type_script`, whitelist and cellDep from the cWBTC tutorial; 185 CKB reserve per side). Test: `cwbtcToHex` rejects more than 8 decimals, non-positive and >= 2^128 values.
- **Task S5 (stretch, 2 h):** Ember Bat swarm + 3 extra room templates. Test: swarm spawns 3 bats with 1 HP each.
- **Task S6 (stretch, 1 h):** spike S-5 keysend with `custom_records` through Bottle; record the result as a roadmap note only.

---

## Hour budget
Core: Phase A 7.5 h, Phase B 33 h, Phase C 23 h = 63.5 h of the 66 h Build budget (2026-12-14 14:49 -> 2026-12-17 08:49 +0700). Stretch (13.5 h) only if core is on schedule. Phase A may start earlier if the plan is approved earlier.

## Self-review notes
- Spec coverage: F-01 (Tasks 3, 17-19), F-02 (4, 17, 20), F-03 (20), F-04 (2, 10), F-05 (6, 8, 11), F-06 (9, 14), F-07 (13, 14, 21), F-08 (8, 12), F-09 (8, 9, 12, 14), F-10 (15), F-11 (7), F-12 (20), F-13..F-16 (S1-S4). Security: auth and rate limits (5), ownership proof (8), payment proofs (9), secrets (7, 16). Verify-phase items (bundle secret scan, contrast, playtests, 5 rehearsals) belong to Phase 5, not this plan.
- Shared names defined once and reused: `HexString` (0), `LastHop`, `ChannelStage`, `ParsedInvoice` (2), `GearId` (6), `rentalState` (13), `ReceiptRow` (14).
