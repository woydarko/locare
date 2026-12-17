# Hackathon State

Single source of truth for `/hackaton`. Update at every phase change and checkpoint. Read this first when resuming a session.

## Event
- Name: Show Me the Use Case: Fiber Network Product Hackathon (Nervos Community Catalyst, supported by CKB Association / CKB DevRel / Fiber team; advisors from BRI Ventures and MDI Ventures)
- Lead (sole editor of this file in team mode): user (solo, with AI coding agent)
- Tracks / prizes targeted: single pool, all projects judged together. Prizes: 1st $6,500, 2nd $4,000, 3rd $3,000, 4th $2,000, 5th $1,000, 5 x $500 commendations, Best Team $1,000. Successful submissions may claim up to $20 AI tooling allowance.
- Deadline: 2026-12-18 23:59 UTC = 2026-12-19 06:59 +0700
- Internal submit target: 2026-12-19 06:29 +0700
- Submission format: CKBoost quest (https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450). Deliverables: project summary; target audience, market research, product-market fit and user acquisition strategy; team name and members; publicly hosted product interface; video demonstration (must show Fiber-connected functionality not visible in the hosted UI); technical breakdown incl. how Fiber is used; future roadmap and go-to-market; AI allowance claim. Must state what is fully working vs mocked/simulated.

## Judging criteria
| Criterion | Weight (if known) | Feature / evidence that covers it |
| --- | --- | --- |
| Functional completeness | Unknown | Golden path: rent gear -> play run -> stream payment -> return (PRD F-xx, set in Phase 2) |
| User flow and experience | Unknown | Game must be genuinely fun and comfortable to play (user requirement) |
| Relevance to Fiber Network and CKB | Unknown | One-way channel streaming payments, custom_records, Spore DOB gear |
| Technical soundness | Unknown | TBD Phase 2 |
| User friendliness | Unknown | TBD Phase 2 |
| Market viability | Unknown | Pitch: rental economy, Indonesian gamer market |
| Documentation quality | Unknown | 8-doc bundle + README + DEMO |
| Practical usefulness | Unknown | TBD Phase 2 |
| Potential for further development | Unknown | Roadmap (Hosted LSP, more games) |

## Hackathon rules (binding points from the official rules page)
- Rules page: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371; CKBoost campaign rules read 2026-12-14: same 7 rules (new projects only, user-facing, code privately available to judges, no plagiarism, submit via CKBoost, no extensions). Quests: Registration, Share your project details (no unedited AI text), Project submission (links only, no attached media).
- Code origin: only NEW projects are prize-eligible; pre-existing or repurposed projects are not. Plagiarism = disqualification. Using public SDKs / tutorial starter code as libraries: assumed allowed (Unresolved, confirm on CKBoost).
- AI tools / models allowed and disclosure required: allowed; up to $20 AI allowance claim. Guidance: understand all AI code, keep scope focused, runnable README, no unedited AI text in quest submissions (scores poorly).
- Team size, tracks per project, eligibility: individuals or teams; teams strongly encouraged; team required for post-hackathon support. Solo entry here.
- License / open-source requirement, IP ownership: code need not be open source but must be privately available to judges.
- Required or forbidden APIs / SDKs: must be a viable user-facing product on Fiber; infrastructure-focused projects are not eligible. No shared public LSP: teams run the Fiber service they need.
- Submission language and limits: Unresolved (assume English). No deadline extensions.

## Environment readiness
- check-env.sh run at: 2026-12-13 18:45 +0700 - missing: bun, solana, anchor (not needed). node v26.13.1, pnpm 12.21.0, cargo/rustc 1.99.1, docker 29.3.1, git, gh present.
- check-deps.sh: 0 missing.
- Accounts, keys (names only), hosting, repo access: Open (CKBoost registration status unknown; hosting not chosen)
- Web3: faucet funds requested at [not yet] - Open
- AI: n.a. (no AI feature planned)

## Phase cursor and clock
Current phase: 6 demo and submit
Last updated: 2026-12-18 01:45 +0700 (Live `8a71a808`: heart no longer drops inside a pillar; before it `a188266f`: stage map, light only from visible sources, gear visuals, the Storm Spear boss freeze fixed; paid boss fight passed. Real CKBoost form read: Registration 2 fields, project details 15, submission 4; SUBMISSION.md maps them. The connected wallet had not registered yet. The builder decided on 2026-12-17 to ship the ElevenLabs audio. The files are on the live site but gitignored, because the terms forbid sharing them as loose files; they are kept in the local branch local/audio-with-files (never push it) and on the builder's disk. Deploy only from this worktree, or the site loses its sound. RUN OVER and blurry text fixed and live; demo stall runs headless from the laptop. Phase 6 drafts written by T3 agents and reviewed: README, docs/DEMO.md, PITCH, SUBMISSION, docs/media screenshots; doc drift fixed. Open for the builder: [fill] items (team name, stall hours, mint-for-judges, AI allowance), rewrite SUBMISSION answers in own words, 5 rehearsals + video, CKBoost submit, LICENSE decision. Phase 5 rehearsals and burner backup still open.)

| Phase | Status | Budget | Planned start -> end | Actual end | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 Intake | Done | - | 2026-12-13 18:45 -> 19:01 +0700 | 2026-12-13 19:01 | Idea chosen after brainstorming |
| 2 Design + docs | Done | 13.8 h | 2026-12-13 19:01 -> 2026-12-14 08:49 +0700 | 2026-12-13 19:25 +0700 | Approved by user (option 1 Buka Lapak, Cloudflare free hosting) |
| 3 Plan | Done | 6 h | 2026-12-14 08:49 -> 14:49 +0700 | 2026-12-13 19:37 +0700 | Plan approved by user ("gass") |
| 4 Build | Done | 66 h | 2026-12-14 14:49 -> 2026-12-17 08:49 +0700 | 2026-12-14 18:30 +0700 | Core 22/22 + stretch S1-S6; golden path live 2026-12-13 23:45 |
| 5 Verify | In progress | 19.8 h | 2026-12-17 08:49 -> 2026-12-18 04:37 +0700 | | incl. audit gate |
| 6 Demo and submit | In progress | 26.4 h | 2026-12-18 04:37 -> 2026-12-19 06:29 +0700 | | submit by internal target |

Over-budget warnings sent: none

## Idea filter result
- One-sentence pitch: Gamers who own rare gear earn from it and players without it can play with it, by renting pixel-dungeon gear per minute with Fiber streaming payments instead of buying it or risking account/item swaps through middlemen.
- Measurable impact claim: estimate - renter pays only for minutes played (e.g. a 4-minute run costs a fraction of a purchase); owner earns while idle gear sits unused. Numbers to be set in PRD, marked as estimates.
- Existing APIs/tools combined: Fiber (browser WASM node via @fiber-pay/sdk, one-way channels, keysend, custom_records), Spore DOB on CKB (gear items, cluster for authenticity), CCC SDK.
- Visible output for judges: playable 2D pixel dungeon in the browser, live per-tick payment meter, owner earnings ticking up.
- Passed filter: Yes, with open risk on fun factor (user requirement: game must be genuinely enjoyable) and on owner-offline payment receipt (to resolve in Phase 2).

## Web3 (if applicable)
- Ecosystem / chain: Nervos CKB L1 + Fiber Network L2
- Network: CKB Testnet (Pudge), Fiber testnet; public peer Bottle (bottle.fiber.channel)
- Testnet deploys pre-approved: Yes (user, 2026-12-13). Mainnet always needs per-action approval.
- Sponsor protocols or bounty tracks: none separate; Fiber + CKB required
- Audit gate: x-ray n.a. (no Solidity) | solidity-auditor n.a. | fizz n.a. | tests [Not run]. CKB scripts, if any, get manual review + ckb-testtool tests.
- Deployments file: docs/hackathon/DEPLOYMENTS.md (to create in Phase 2)

## User decisions (2026-12-13)
- Product / game name: **Locare** (Latin: "to rent"). Repo folder stays `sewa-gear`.
- Payment receipt model: **Option 1 "Buka Lapak"** (changed from option 3 on 2026-12-13 to avoid a paid server/LSP): browser Fiber nodes, payments route through public Bottle, owners earn only while their stall tab is open. Hosted LSP moved to roadmap.
- Solo with AI agent; available full days until deadline.
- Idea B "Sewa Gear" (rent gear per minute in a 2D pixel dungeon). Game must be genuinely playable and comfortable, not only a tech demo.
- Style: 2D pixel art.
- Rentals are shared (non-exclusive): several players may rent the same listing at once, each paying per minute (2026-12-13). Say so in README.
- Earlier option A (buyer-specific listing) chosen for any atomic sale flow; other intake defaults accepted: thin-but-fun game, English UI/docs with Indonesian story in pitch, CKB as main asset, cWBTC stretch.

## Execution setup (user decision 2026-12-13)
- Initial commit + worktree `feat/locare-mvp` approved (plan Task 0).
- Herdr could not be driven from this session (not inside a Herdr pane). Switched to **T3 Code** (user OK): orchestrator = this Claude session; agents run as T3 threads in project `ef0a7d4e-c233-4eed-aa42-f2104a74bdfd`, controlled with `t3 thread start/send/show`.
- Reviewer thread: `mcp:9633767e-b630-4bcc-b47d-090e584f2b14` (claudeAgent / claude-opus-5-5, effort=high); the first one `mcp:ed5d2c61-...` filled up and failed 2026-12-14. Writer threads: README+DEMO `mcp:4323ec16-6d8f-49e4-a794-3c394bbad937`, PITCH+SUBMISSION `mcp:72579cba-fca0-48f1-9960-0e59916f46e3` (claude-sonnet-5-5).
- Creative thread: `mcp:2552b468-929c-476b-a9db-99f2a754c31c` (antigravity / gemini-pro-orchestrator).
- Art source: Pixel Art Atlas 1.4M (CC0) first; agy generates matching sprites for gaps.
- GitHub: https://github.com/woydarko/locare (public), `main` pushed from `worktree-locare-mvp` (user approved 2026-12-13).
- Worktree: `.claude/worktrees/locare-mvp`, branch `worktree-locare-mvp` (native tool name; plan said feat/locare-mvp).
- Advisor/reviewer: Claude Opus 5.5, high effort (Herdr agent kind `claude`, or `agy --model claude-opus-5-5-high`).
- Creative agent (UI, pixel art, assets, audio direction): `agy` with model `gemini-pro-orchestrator` (Orchestrator Carbon; variants `-neon`, `-argon` exist).
- Herdr skill rule: Herdr can only be controlled from inside a Herdr-managed pane.

## Scope
- Plan: docs/superpowers/plans/2026-12-13-locare-mvp.md
- Ship now (core): Tasks 0-21 (Phase A spikes 0-2, Phase B walking skeleton 3-16 deployed by 2026-12-15 17:00 +0700, Phase C fun 17-21) - 63.5 h estimated
- Stretch (auto-cut if behind at 2026-12-15 23:49 +0700): S1 trinkets, S2 channel close, S3 gamepad, S4 cWBTC, S5 bat swarm + rooms, S6 keysend spike
- Post-hackathon: Hosted LSP (owners earn offline), atomic gear sale (HTLC lock), more games sharing gear, mainnet, wallet connector, mobile

## Hourly checkpoints (lead consolidates from `docs/hackathon/log/*.md`; solo: write here)
| Time | Time left | Core done / total | Cut decision |
| --- | --- | --- | --- |
| 2026-12-13 19:01 +0700 | 5d 11h 58m | 0 / 0 | none |
| 2026-12-13 19:43 +0700 | ~5d 11h | 1 / 22 (Task 0) | none |
| 2026-12-13 19:51 +0700 | ~5d 11h | 2 / 22 (Task 1 deployed) | none |
| 2026-12-13 20:12 +0700 | ~5d 10h | 3 / 22 (Task 2: S-1..S-3 passed) | none; Phase A done ahead of 2026-12-14 14:49 target |
| 2026-12-13 20:22 +0700 | ~5d 10h | 6 / 22 (Tasks 3-5) | none |
| 2026-12-13 22:59 +0700 | ~5d 9h | 8 / 22 (Tasks 6, 8; Task 7 code only) | none |
| 2026-12-13 23:08 +0700 | ~5d 9h | 9 / 22 (Task 7 minted) | none |
| 2026-12-13 23:31 +0700 | ~5d 8h | 13 / 22 (Tasks 9-12) | none; next Tasks 13-16 (rental runtime, summary, walking skeleton by 2026-12-15 17:00) |
| 2026-12-13 23:45 +0700 | ~5d 7h | 17 / 22 (Tasks 13-16; golden path live) | none; next Phase C Tasks 17-21 (enemies, rooms, boss, juice/audio, art) |
| 2026-12-14 12:02 +0700 | ~4d 19h | 22 / 22 core (Tasks 0-21) | none; next: human playtest + balance, review fixes, stretch S1-S6 if time |
| 2026-12-14 20:45 +0700 | ~4d 10h | 22 / 22 core + S1-S6 | none; Phase 5 verify, then Phase 6 |

## Unresolved
- CKBoost rules read 2026-12-14: nothing on starter code; we use public SDKs as libraries only - closed
- CKBoost: registration not done with the connected wallet on 2026-12-17 - owner: user, first thing
- Feasibility spikes S-1..S-6: done (DEPLOYMENTS.md) - closed
- Hosting: Cloudflare Pages + Functions + D1 live at https://locare-2mm.pages.dev - closed
- Faucet funds: spike-A/B funded with CKB and cWBTC - closed
- Rules note: the brief says there is no shared public LSP and teams run their own Fiber service; Locare runs a Fiber node in every browser and routes through the public Bottle node (no LSP). Say this plainly in SUBMISSION - owner: builder
