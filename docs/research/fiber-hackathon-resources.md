# Fiber Network Product Hackathon — Resource Pack

Dikumpulkan 2026-12-12. Deadline submit: **Jum 18 Des 2026, 23:59 UTC** (= Sab 19 Des 06:59 WIB).

## 0. Wajib dulu
- Pengumuman: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371
- Daftar + quest + submit (CKBoost): https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450
- Telegram "Build on CKB" (support harian, DevRel Fiber ada di sini): https://t.me/+FpFa74ubID4xNzg0
- Faucet testnet CKB: https://faucet.nervos.org/
- Quest "project details" sudah buka di CKBoost (target user, masalah, market research, user validation, GTM, cara pakai Fiber). Quest deliverables final buka minggu terakhir.

## 1. Paket docs resmi hackathon (mulai di sini)
Repo: https://github.com/RetricSu/fiber-hackathon-docs
- `resources.md` — daftar tool/SDK/demo terkurasi
- `onboarding.md` — jalur belajar: konsep → node → payment pertama → SDK → Hosted LSP
- `tutorials/fiber-game.md` — game 2 pemain (hold invoice + adaptor signature)
- `tutorials/fiber-l402.md` — paywall HTTP 402 (API/artikel bayar per akses)
- `tutorials/hosted-lsp.md` — wallet tanpa node lokal (devnet/testnet saja)

Pilih tutorial sesuai ide:
| Ide produk | Tutorial |
|---|---|
| Wallet / app mobile tanpa node lokal | hosted-lsp |
| Game, taruhan, fair protocol | fiber-game |
| Paywall, API berbayar, pembayaran agent AI | fiber-l402 |

## 2. Docs resmi Fiber (fiber.world)
- Overview: https://www.fiber.world/docs
- Cara kerja (ada simulasi): https://www.fiber.world/docs/how-it-works
- Light paper: https://www.fiber.world/docs/res/light-paper
- Glossary: https://www.fiber.world/docs/res/glossary
- Toolchain overview (pilih fnn / fiber-js / fiber-ffi): https://www.fiber.world/docs/build/toolchain
- Tutorial interaktif (disarankan panitia): https://www.fiber.world/docs/build/interactive-tutorials
- RPC reference: https://www.fiber.world/docs/api-reference
- JS SDK `@ckb-ccc/fiber`: https://www.fiber.world/docs/build/sdk/js
- Contoh game micropayment pakai SDK: https://www.fiber.world/docs/build/gaming/simple-game
- Showcase: https://www.fiber.world/showcase

Quick start:
- Run node: https://www.fiber.world/docs/quick-start/run-a-node
- Basic transfer: https://www.fiber.world/docs/quick-start/basic-transfer
- Transfer stablecoin: https://www.fiber.world/docs/quick-start/transfer-stablecoin
- Multi-hop ke node publik testnet: https://www.fiber.world/docs/quick-start/multi-hop-transfer
- Network resources (node publik, dll): https://www.fiber.world/docs/quick-start/network-resources
- Backup: https://www.fiber.world/docs/operate/backup

Hosted LSP (wallet tanpa node lokal):
- Konsep: https://www.fiber.world/docs/concept/liquidity/hosted-lsp
- Build wallet (Rust signer): https://www.fiber.world/docs/build/sdk/hosted-lsp
- Run LSP sendiri: https://www.fiber.world/docs/operate/hosted-lsp
- TS SDK (komunitas): https://www.fiber.world/docs/build/community-sdk/fiber-lsp-sdk
- Artikel forum "Fiber LSP — The Last Piece of the Puzzle for Mobile Wallets" (config `lsp`, biscuit keys): https://talk.nervos.org/t/fiber-lsp-the-last-piece-of-the-puzzle-for-mobile-wallets/11408

## 3. Repo inti
- Fiber node (FNN, Rust): https://github.com/nervosnetwork/fiber
  - Rilis: stable **v0.10.1** (13 Nov); RC **v0.11.0-rc1** (27 Nov) & **rc2** (2 Des). Hosted LSP hanya di v0.11 RC.
  - Butuh CKB node **v0.209.0+**.
  - Install cepat: `curl -sSfL https://raw.githubusercontent.com/nervosnetwork/fiber/main/tools/install/install.sh | bash`
  - Docker: `nervos/fiber` / `ghcr.io/nervosnetwork/fiber`
  - Docs di repo: light paper, RPC README (`crates/fiber-lib/src/rpc/README.md`), invoice spec, `docs/lsp.md`, `docs/public-nodes.md`, `docs/fiber-node-wss.md`, `docs/payment-lifecycle.md`
- Fiber scripts (on-chain): https://github.com/nervosnetwork/fiber-scripts
- ckb-cli (export key untuk FNN): https://github.com/nervosnetwork/ckb-cli

## 4. SDK & library
Resmi:
- `@ckb-ccc/fiber` — JS/TS SDK ke node yang sudah jalan (titik awal untuk kebanyakan app)
- `@nervosnetwork/fiber-js` — node Fiber WASM di browser (butuh header COOP/COEP, ukuran WASM besar)
- `fiber-lsp-sdk` (Rust crate, v0.11.0-rc1) — wallet native via Hosted LSP
- `@ckb-ccc/ccc` + `@ckb-ccc/connector-react` — wallet/transaksi CKB: https://docs.ckbccc.com/

Komunitas (eksperimental):
- `@fiber-pay/sdk`, `@fiber-pay/react`, `@fiber-pay/cli`: https://github.com/RetricSu/fiber-pay
- `fiber-lsp-sdk@0.1.1` (TS, Node 24+): https://github.com/joii2020/fiber-lsp-sdk-ts
- `fiber-lab` (CLI devnet LSP): https://github.com/joii2020/fiber-lab
- `fiber-ffi`: https://github.com/joii2020/fiber-ffi

## 5. Tool dev
- `fnn-cli` (bundled di release): `info`, `peer list_peers`, `channel list_channels`
- Docker-compose 3 node lokal + frontend: https://github.com/HappySonnyDev/fiber-demo-startup/tree/demo-0.8
- Fiber Node Installer (Win/Linux + dashboard): https://github.com/tecmeup123/fiber-node-installer
- Fiber Studio (desktop app): https://github.com/chukwuma619/fiber-studio

## 6. Demo / template untuk dicontek pola
| Demo | Stack | Isi |
|---|---|---|
| fiber-game | Rust Axum + JS | RPS & tebak angka, hold invoice, adaptor sig — https://github.com/quake/fiber-demo/tree/main/fiber-game |
| fiber-escrow | Rust Axum + JS | Escrow pakai hold invoice — https://github.com/quake/fiber-demo/tree/main/fiber-escrow |
| fiber-l402 | Express + Astro + React | Paywall L402 — https://github.com/RetricSu/fiber-l402 |
| fiber-x402-blog | — | x402 native di node (eksperimen) — https://github.com/RetricSu/fiber-x402-blog |
| fiber-audio-player | React TS | Bayar per detik audio — https://github.com/RetricSu/fiber-audio-player |
| fiber-charge-sim | Browser | Simulasi charging EV — https://github.com/HappySonnyDev/fiber-charge-sim |
| browser extension | Extension | https://github.com/joii2020/fiber-browser-extension-demo |
| android | Android | https://github.com/joii2020/fiber-android-demo |

Post forum demo: EV "Charge as you go" & "Fiber chat" (link di thread pengumuman).

## 7. Video sesi pra-hackathon
- Building a Successful Blockchain Startup (BRI Venture): https://youtu.be/-06aWaIQ04c
- Intro CKB development (Cell model, CKB-VM, CCC, OffCKB): https://youtu.be/qteVuDGQbTc
- Intro Fiber Network & Hosted LSP: https://youtu.be/e_rr0K62XxY
- What Makes a Startup Investable (MDI Ventures): https://youtu.be/UeVrk3Q4Zg0

## 8. Getting started (pengumuman) — SUDAH DIBACA SEMUA, ringkasan per link

### 8.1 Nervos Blockchain — https://docs.nervos.org/docs/ckb-fundamentals/nervos-blockchain
- CKB = L1 Nervos, fokus keamanan + desentralisasi; L2 (mis. Fiber) urus skalabilitas.
- 1 CKByte = hak simpan 1 byte on-chain. Juga bayar fee. Bisa di-deposit ke Nervos DAO.
- Smart contract jalan di CKB-VM (RISC-V), bisa Rust/C/JS. Konsensus PoW NC-Max.

### 8.2 How CKB Works — https://docs.nervos.org/docs/getting-started/how-ckb-works
- Cell Model (mirip UTXO): tx konsumsi Live Cell → bikin Cell baru. Cell immutable; update = consume + create.
- Tiap Cell min **61 CKB** (praktis ≥62 CKB). Penting untuk hitung modal buka channel.
- Script = `code_hash` + `hash_type` + `args`. **Lock Script** (wajib, kepemilikan) vs **Type Script** (opsional, aturan state).
- Lock default `secp256k1_blake160_sighash_all`. Script return 0 = valid.
- Cycles: batas per blok `max_block_cycles` = 3.5 miliar (Mainnet MIRANA), tidak ada batas per tx.
- Alur tx: create → sign → broadcast → validate → propagate (mempool) → confirm.

### 8.3 Quick Start (dari 8.2) — https://docs.nervos.org/docs/getting-started/quick-start
- Devnet lokal: `npm install -g @offckb/cli` (Node 20+, offckb ≥0.4.0) → `offckb node`
  - Proxy RPC debug `http://127.0.0.1:28114`, RPC langsung `http://127.0.0.1:8114`
  - `offckb accounts` (akun pre-funded), `offckb clean` (reset), `offckb system-scripts --network testnet`
- Tutorial dApp 2–10 menit: transfer CKB, store data on cell, buat token xUDT, buat DOB (Spore).
- Script: Rust Quick Start; SDK JS/TS = **CCC**: https://docs.nervos.org/docs/sdk-and-devtool/ccc
- Jaringan: testnet = **Pudge**, prefix alamat `ckt`, explorer https://pudge.explorer.nervos.org/ ; mainnet prefix `ckb`.
- RPC publik testnet (komunitas, jangan untuk produksi): `https://testnet.ckbapp.dev/`, `https://testnet.ckb.dev/`. Indexer sudah termasuk di RPC sejak v0.105.0.
- Urutan dev disarankan: Devnet → Testnet → Mainnet.

### 8.4 AI Resources — https://docs.nervos.org/docs/ai-agents/ai-resource
- File LLM: https://docs.nervos.org/llms.txt (peta docs) & https://docs.nervos.org/llms-full.txt (korpus penuh untuk RAG).
- **MCP CKB AI** (alpha, komunitas): `claude mcp add --transport http ckb-ai https://mcp.ckbdev.com/ckbai` — repo https://github.com/sonami-tech/ckb-mcp
- **CKB Dev Skills** (skill agent): `git clone -b dev.v0.1-2 https://github.com/joii2020/ckb-dev-skills.git` → `./install.sh`
- Blok "Agent Instructions" siap tempel ke `CLAUDE.md`/`AGENTS.md`. Isi default: dApp pakai CCC (`@ckb-ccc/shell`, `@ckb-ccc/connector-react`); script pakai Rust + `ckb-std`; template `ckb-script-templates`; test `ckb-testtool`; debug `ckb-debugger`; devnet OffCKB; deploy upgradeable pakai Type ID; serialisasi Molecule; **payment channel / pembayaran off-chain frekuensi tinggi → Fiber (`fnn`)**.

### 8.5 Learning CKB (24 lesson, 5 fase) — https://website-sooty-chi-72.vercel.app/lessons
- F1 Foundations: cell model, anatomi tx, kapasitas, setup devnet + CCC, transfer pertama, cell explorer.
- F2 Scripts: lock/type, hash lock script (C) — **relevan untuk paham HTLC Fiber**, debugging, counter, Molecule, CKB-VM.
- F3 Token: xUDT, Spore NFT, Omnilock, composability, cell management.
- F4 Infra: RPC dashboard, full node, light client.
- F5 Production: RGB++, DEX, NFT marketplace, mainnet deploy.
- Untuk hackathon ini cukup F1 + lesson 7–8.

### 8.6 Learn CKB in 45 Minutes — https://github.com/truthixify/learn-ckb-in-45-minutes
- 13 catatan singkat (2–5 menit): cells/scripts, tx, script id, NC-Max, ekonomi, UDT, CKB-VM, pola off-chain/on-chain, **Since field (time lock)**, dep groups, witnesses, script groups, script Rust pertama (`password-lock`).
- Butuh Rust, Clang ≥18, cargo-generate, ckb-debugger.

### 8.7 What is Fiber Network — https://www.fiber.world/docs
- Stablecoin: tes di **Testnet saja**, tutorial pakai token **cWBTC**.
- Kategori use case + demo hidup (inspirasi ide):
  - Bayar per pemakaian: Fiber Audio Player https://fiber-audio-player.vercel.app/ , EV Charging
  - Checkout/akses: **Fiber Checkout** (gaya Stripe, React/Next) https://fiber-checkout.vercel.app/ , Fiber L402 https://fiber-l402-web.vercel.app/
  - Komunitas/kreator: **Fiber Link** (tipping) https://fiberlink.me/
  - Interaktif/otonom: micro-payment game https://github.com/nervosnetwork/fiber-docs/tree/master/example/simple-game , FiberAgentPay https://github.com/Jeremicarose/FiberAgentPay , Fiber402 https://github.com/David-Pjs/fiber402
  - Tools: Fiber Dashboard https://dashboard.fiber.channel/ , Fiber Studio https://fiber-desktop.vercel.app/

### 8.8 Fiber Storybook — https://talk.nervos.org/t/fiber-storybook-explaining-fiber-through-pico-s-airport-journey/
- Demo interaktif (desktop) https://fiber-storybook-seven.vercel.app/ — repo https://github.com/yfeng2824/fiber-storybook
- Bab 1: bayar nap pod per menit (streaming payment). Bab 2: satu "Airport Pass" = hub node; bayar banyak layanan, termasuk bridging CKB → sats via Lightning.
- Bagus untuk ide pitch: jelaskan nilai Fiber lewat cerita sehari-hari.

### 8.9 Interactive tutorials — https://www.fiber.world/docs/build/interactive-tutorials
Pakai node WASM di browser + Testnet:
| Level | Tutorial |
|---|---|
| Beginner ~10m | Connect WASM node ke peer publik — /docs/build/connect-wasm-node |
| Intermediate ~15m | Buka channel + kirim payment (keysend) — /docs/build/open-channel-payment |
| Intermediate ~20m | Channel satu arah (private) — /docs/build/unidirectional-channel |
| Intermediate ~20m | Tutup channel + ambil dana on-chain — /docs/build/close-channel |
| Hard ~25m | Invoice multi-hop lewat node publik — /docs/build/multi-hop-invoice |
| Hard ~20m | **Hold invoice** (settle/cancel manual) — /docs/build/hold-invoice |
| Hard ~25m | Bayar untuk hasil terverifikasi — /docs/build/verified-result-payment |
| Hard ~30m | Buka data terenkripsi pakai preimage (AES-GCM) — /docs/build/encrypted-data-payment |
| Hard ~25m | Bayar pakai cWBTC — /docs/build/cwbtc-payment |
(prefix: https://www.fiber.world)
Menu docs lain yang ada: Config Reference, Troubleshooting FAQ, **Fiber Cheat Code** (/docs/res/cheat-code), Architecture, Cross-Chain HTLC.

#### 8.9b Isi 9 tutorial (SUDAH DIBACA)
Stack semua tutorial: **Next.js + `@fiber-pay/sdk@0.3.1` + `@nervosnetwork/fiber-js@0.10.1`** (node WASM di browser, IndexedDB, WSS). Install:
`npm pkg set 'overrides.@fiber-pay/sdk.@nervosnetwork/fiber-js=0.10.1'` lalu `npm install --save-exact @fiber-pay/sdk@0.3.1 @nervosnetwork/fiber-js@0.10.1`
- Wajib header **COOP `same-origin` + COEP `require-corp`** (SharedArrayBuffer) → atur di `next.config.mjs` / host.
- Peer publik testnet **Bottle**: address `/dns4/bottle.fiber.channel/tcp/443/wss/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo`, pubkey `0x02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71`. Node browser **hanya bisa memulai koneksi, tidak bisa menerima** → semua lewat Bottle.
- Biaya channel: **500 CKB** (100 cadangan settle + 400 bisa dipakai) + fee. Bottle auto-accept & menyumbang 250 CKB (150 bisa dipakai) di sisinya → penerima baru langsung punya inbound ~150 CKB.
- State channel: NEGOTIATING_FUNDING → COLLABORATING_FUNDING_TX → SIGNING_COMMITMENT → AWAITING_TX_SIGNATURES → AWAITING_CHANNEL_READY → CHANNEL_READY (≤ ~1 menit). Faucet butuh ~30 detik.
- Jumlah: CKB → shannon hex pakai BigInt (`500 CKB = 0xba43b7400`). Invoice testnet `currency: 'Fibt'`, prefix `fibt...`, `expiry: '0xe10'` (1 jam), `allow_trampoline_routing: true`.
- Status invoice: Open / Received / Paid / Cancelled / Expired. Sukses = payer `Success` **dan** invoice `Paid`.
- API yang dipakai: `startFiber/node.start`, `connectPeer`, `openChannel`, `listChannels({include_closed})`, `sendPayment({keysend|invoice, trampoline_hops, max_fee_amount, udt_type_script})`, `waitForPayment`, `newInvoice`, `getInvoice`, `settleInvoice`, `cancelInvoice`, `parseInvoice`, `shutdownChannel({force:false})`, `waitForInvoiceStatus`.

Per tutorial:
1. **connect-wasm-node** — start node tanpa bootnode, lalu `connectPeer` ke Bottle; pola React `useRef` untuk node. Zip: /downloads/fiber-connect-wasm-node.zip
2. **open-channel-payment** — alamat funding dari `default_funding_lock_script`, `watchCkbBalance` polling `get_cells_capacity` tiap 5 dtk, buka channel `public:true`, kirim **keysend** (tanpa invoice). Catatan produksi: enkripsi key, backup, verifikasi server-side kalau payment membuka akses. Zip: /downloads/fiber-channel-payment.zip
3. **unidirectional-channel** — `one_way:true` wajib `public:false`; hanya pembuka yang bisa bayar → cocok untuk **pelanggan → merchant** (deposit prabayar).
4. **close-channel** — pulihkan channel lama setelah refresh, `shutdownChannel` kooperatif, polling `include_closed` sampai `CLOSED`, bandingkan saldo on-chain sebelum/sesudah.
5. **multi-hop-invoice** — A → Bottle → C via `trampoline_hops:[bottle]`, budget fee `max_fee_amount '0x5f5e100'` (1 CKB). Batas jumlah = min(likuiditas keluar A − 1 CKB, likuiditas Bottle→C). Fitur "restore receiving liquidity" (C kirim balik lewat Bottle).
6. **hold-invoice** — buat preimage sendiri, invoice hanya berisi SHA-256 hash (`hash_algorithm:'sha256'`); penerima `Received` / pembayar `Inflight` = **jendela keputusan** → `settleInvoice` atau `cancelInvoice`. Pakai *last-hop hint* agar tidak perlu menunggu gossip.
7. **verified-result-payment** — bayar ditahan dulu → solver kirim hasil → kode deterministik cek → rilis preimage atau cancel. Cocok untuk: hasil komputasi, CI/test lulus, milestone, outcome oracle. **Tidak cocok untuk hal subjektif** kecuali ada reviewer + aturan sengketa + timeout. Zip: /downloads/fiber-verified-result-payment.zip
8. **encrypted-data-payment** — penjual enkripsi data AES-256-GCM, **kunci AES = preimage invoice**; pembeli bayar → preimage terbuka → dekripsi. "Offer" JSON portabel (ciphertext, iv, invoice, paymentHash, lastHop). Ide resmi: jual riset, analisis on demand, download file berbayar. Zip: /downloads/fiber-encrypted-data-payment.zip
9. **cwbtc-payment** — aset UDT ditentukan oleh **type script** (bukan ticker); butuh whitelist + cellDep; channel cWBTC cadangan **185 CKB per sisi**, siapkan ~500 CKB; `funding_udt_type_script` saat buka, `udt_type_script` saat bayar. Faucet cWBTC 100 token: https://faucet-cwbtc.ckb.dev/guide.html

### 8.10 Showcase — https://www.fiber.world/showcase
33 proyek. Yang paling relevan untuk produk: Fiber Audio Player, Fiber Link, Fiber Checkout, Fiber L402, Fiber Chat, FiberQuest (game retro), **BlackBox (POS merchant)**, EV Charging, Fiber Game, Fiber Escrow, Agent Pay, FiberAgentPay, Fiber402, Omniflow, PactAgent, CKB Alpha Agent. Tools: Dashboard, Simulator, WASM Demo, Fiber Pay CLI, Studio, Demo Startup, Python testnet demo.
→ **Cek ide kamu tidak duplikat** proyek di sini (aturan: wajib proyek baru).

### 8.11 Charge-as-You-Go (EV) — https://talk.nervos.org/t/charge-as-you-go-running-fiber-network-inside-an-ev-charging-scenario-fiber-network/
- Live: https://54-180-28-237.sslip.io — repo https://github.com/HappySonnyDev/fiber-charge-sim
- Pola teknis yang bisa dicontek: **node WASM di browser + login Passkey** (tanpa seed phrase), user cuma 1 channel ke Router/Hub, invoice dibayar tiap 5 detik (0.5 CKB/5s), animasi hanya dari callback sukses payment, admin dashboard (fee hub 10%, revenue per stasiun).
- Saran modal channel ≥100 CKB.
- Insight bisnis (berguna untuk deliverable GTM): mulai **model platform** (kita jalankan Router, merchant tinggal colok) → "thicken the platform, thin the protocol" → multi-router. Keterbatasan yang diakui: 1 router, pre-funding manual, WASM kadang tidak kompatibel.

### 8.12 Fiber-chat — https://talk.nervos.org/t/fiber-chat-a-decentralized-social-demo-based-on-fiber-network/
- Repo https://github.com/chenyukang/fiber-chat — `docker run --rm -p 3000:3000 chenyukang/fiber-chat:latest`
- Trik: pesan JSON ditaruh di **`send_payment.custom_records`** + keysend nominal kecil → pesan ikut routing onion, hop dapat fee, hop tidak bisa baca isi, spam jadi mahal.
- Backend Rust: panggil JSON-RPC, polling payment history tiap node, rekonstruksi timeline. Bundle lokal: CKB devchain + 3 node + channel + likuiditas dua arah otomatis.
- Ide lanjutan yang belum dibuat: E2E encryption, identitas wallet, grup/forum/microblog.

### 8.13 Faucet — https://faucet.nervos.org/
- Maks **300.000 CKB per alamat per bulan kalender**, pilihan klaim 10.000 / 100.000. Alamat testnet prefix `ckt`.

### 8.14 Hackathon sebelumnya "Gone in 60ms" (infra) — https://talk.nervos.org/t/gone-in-60ms-fiber-network-infrastructure-hackathon-announcement
- 1–15 Juli 2026, $20k, 3 kategori infra (wallet/payment UX, node/routing/cross-chain, merchant/likuiditas/LSP).
- Ada **dokumen ide** (Google Doc): https://docs.google.com/document/d/1mfO4SQfiDcKZOOjzW80bCOTadqmDIq88WM1Ty2UmCEg/edit — dan rujukan Lightning Builders' Guide https://docs.lightning.engineering/
- Pelajaran: infra dari hackathon itu bisa dipakai sebagai komponen produkmu; tapi produk sekarang wajib user-facing.

## 9. Checklist sebelum build (dari resources.md + aturan)
- [ ] Daftar CKBoost + isi quest project details
- [ ] Dapat CKB testnet dari faucet
- [ ] Pilih jalur: node lokal (FNN v0.10.1) / docker-compose / Hosted LSP (v0.11 RC, testnet only)
- [ ] Pahami beda tx on-chain CKB (lambat, final) vs payment Fiber (instan, butuh likuiditas channel)
- [ ] Pilih integrasi: JSON-RPC langsung / `@ckb-ccc/fiber` / CCC / `fiber-lsp-sdk`
- [ ] Rencana hosting publik UI; node Fiber dijalankan sendiri (tidak ada LSP publik bersama)
- [ ] Video demo tunjukkan flow Fiber yang tidak terlihat di UI hosted
- [ ] Tulis jujur bagian yang di-mock
- [ ] Deliverables: summary, target user/market/PMF/akuisisi, tim, UI hosted, video, technical breakdown, roadmap+GTM, klaim AI $20
- [ ] Wajib produk user-facing BARU, bukan infra

## 10. Tips AI (chenyukang, dari thread)
- Pahami tiap perubahan kode dari AI; project kecil yang jalan > codebase besar yang tak bisa dijelaskan
- Scope fokus, README yang bisa dijalankan
- Jangan submit teks quest mentah dari AI — juri gampang lihat, skor rendah
